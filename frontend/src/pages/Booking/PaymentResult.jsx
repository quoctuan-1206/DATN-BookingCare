import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Header from "../../components/common/Header/Header";
import Footer from "../../components/common/Footer/Footer";
import paymentService from "../../services/payment.service";
import { shouldStopPolling } from "../../utils/payment";
import {
  getInitialPaymentViewState,
  getPaymentTargetKey,
} from "../../utils/payment-result";
import toast from "react-hot-toast";

const POLL_INTERVAL_MS = 2000;
const POLL_TIMEOUT_MS = 30000;

function PaymentResult() {
  const [searchParams] = useSearchParams();
  const invoiceId = searchParams.get("invoiceId");
  const clinicalOrderId = searchParams.get("clinicalOrderId");
  const statusParam = searchParams.get("status");
  const invalidStatus =
    statusParam === "invalid" || statusParam === "not_found";
  const targetKey = getPaymentTargetKey(
    invoiceId,
    clinicalOrderId,
    invalidStatus,
  );

  // Keyed remount: mỗi invoice/clinical order có state, refs và interval riêng.
  // Target đổi -> instance cũ unmount/cleanup trước khi instance mới render,
  // nên không có frame nào hiển thị dữ liệu hoặc pollingStopped của target cũ.
  // invalidStatus nằm trong key nên đổi statusParam cũng remount sạch state.
  return (
    <PaymentResultContent
      key={targetKey}
      invoiceId={invoiceId}
      clinicalOrderId={clinicalOrderId}
      statusParam={statusParam}
      invalidStatus={invalidStatus}
      targetKey={targetKey}
    />
  );
}

function PaymentResultContent({
  invoiceId,
  clinicalOrderId,
  statusParam,
  invalidStatus,
  targetKey,
}) {
  const hasTarget = Boolean(invoiceId || clinicalOrderId);
  const initialView = getInitialPaymentViewState({ hasTarget, invalidStatus });

  const [loading, setLoading] = useState(initialView.loading);
  const [paymentData, setPaymentData] = useState(initialView.paymentData);
  const [retrying, setRetrying] = useState(false);
  const [fetchError, setFetchError] = useState(initialView.fetchError);
  const [pollingStopped, setPollingStopped] = useState(
    initialView.pollingStopped,
  );
  const [pollCycle, setPollCycle] = useState(0);

  const pollIntervalRef = useRef(null);
  const activeRef = useRef(true);
  const activeKeyRef = useRef("");
  const inFlightRef = useRef(null);

  const stopPolling = useCallback(() => {
    if (pollIntervalRef.current) {
      window.clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
  }, []);

  const checkStatus = useCallback(async () => {
    if (!invoiceId && !clinicalOrderId) return;
    // Không mở request mới khi giao dịch này vẫn còn request đang bay,
    // tránh chồng lấn và tránh phản hồi cũ ghi đè kết quả mới.
    if (inFlightRef.current?.key === targetKey) return;

    const token = {};
    inFlightRef.current = { key: targetKey, token };

    try {
      const res = clinicalOrderId
        ? await paymentService.getClinicalStatus(clinicalOrderId)
        : await paymentService.getStatus(invoiceId);
      // Bỏ qua phản hồi của giao dịch khác/đã rời trang
      if (!activeRef.current || activeKeyRef.current !== targetKey) return;

      setPaymentData(res);
      setFetchError(null);
      setLoading(false);

      // Dừng polling khi đã thanh toán thành công hoặc không thể thử lại
      if (shouldStopPolling(res)) stopPolling();
    } catch (error) {
      if (!activeRef.current || activeKeyRef.current !== targetKey) return;
      setFetchError(error);
      setLoading(false);
    } finally {
      if (inFlightRef.current?.token === token) inFlightRef.current = null;
    }
  }, [clinicalOrderId, invoiceId, stopPolling, targetKey]);

  useEffect(() => {
    if (!hasTarget || invalidStatus) return undefined;

    activeRef.current = true;
    activeKeyRef.current = targetKey;
    stopPolling();

    // Chủ động kích hoạt đồng bộ querydr 1 lần ở nền nếu giao dịch chưa có status=failed,
    // đảm bảo môi trường local (không có ngrok IPN) chốt PAID ngay lập tức.
    if (statusParam !== "failed") {
      const syncPromise = clinicalOrderId
        ? paymentService.queryTransaction("clinical", clinicalOrderId)
        : paymentService.queryTransaction("clinic", invoiceId);
      syncPromise
        .then((res) => {
          if (activeRef.current && activeKeyRef.current === targetKey && res?.synced) {
            checkStatus();
          }
        })
        .catch(() => {
          // Bỏ qua lỗi querydr tạm thời, tiếp tục polling DB bình thường
        });
    }

    // Gọi ngay sau khi commit. Dùng timeout để không gọi setState đồng bộ trong thân effect.
    const initialCallId = window.setTimeout(checkStatus, 0);

    let elapsedMs = 0;
    pollIntervalRef.current = window.setInterval(() => {
      if (!pollIntervalRef.current) return;

      elapsedMs += POLL_INTERVAL_MS;
      if (elapsedMs >= POLL_TIMEOUT_MS) {
        stopPolling();
        setPollingStopped(true);
        return;
      }

      checkStatus();
    }, POLL_INTERVAL_MS);

    return () => {
      activeRef.current = false;
      window.clearTimeout(initialCallId);
      stopPolling();
    };
  }, [checkStatus, clinicalOrderId, hasTarget, invalidStatus, invoiceId, pollCycle, statusParam, stopPolling, targetKey]);

  const handleRecheck = async () => {
    setPollingStopped(false);
    try {
      if (clinicalOrderId) {
        await paymentService.queryTransaction("clinical", clinicalOrderId);
      } else if (invoiceId) {
        await paymentService.queryTransaction("clinic", invoiceId);
      }
    } catch {
      // Nếu querydr lỗi tạm thời, tiếp tục kiểm tra trạng thái DB bình thường
    }
    setPollCycle((cycle) => cycle + 1);
  };

  const handleRetryPayment = async () => {
    if (!invoiceId && !clinicalOrderId) return;
    setRetrying(true);
    try {
      const res = clinicalOrderId
        ? await paymentService.createClinicalPaymentUrl(clinicalOrderId)
        : await paymentService.createPaymentUrl(invoiceId);
      if (res?.payment_url) {
        window.location.assign(res.payment_url);
      } else {
        toast.error("Không nhận được link thanh toán từ hệ thống");
      }
    } catch (error) {
      const msg = error.response?.data?.message || "Không thể tạo lại link thanh toán";
      toast.error(msg);
    } finally {
      setRetrying(false);
    }
  };

  // 1. Trạng thái không hợp lệ, lỗi tham số hoặc lỗi mạng khi tải trạng thái
  if (
    invalidStatus ||
    (!loading && !invoiceId && !clinicalOrderId) ||
    (!loading && fetchError && !paymentData)
  ) {
    const isFetchError = Boolean(fetchError && !paymentData);
    return (
      <>
        <Header />
        <section className="section booking-section">
          <div className="container">
            <div className="booking-success-card">
              <div
                className="success-icon"
                style={{ backgroundColor: "#ef4444", color: "#fff" }}
                aria-hidden="true"
              >
                ✕
              </div>
              <p className="booking-eyebrow">Cổng thanh toán VNPAY</p>
              <h1>
                {isFetchError
                  ? "Không thể tải thông tin thanh toán"
                  : "Thông tin thanh toán không hợp lệ"}
              </h1>
              <p className="success-message">
                {isFetchError
                  ? "Đã xảy ra lỗi khi kiểm tra trạng thái thanh toán từ máy chủ. Vui lòng tải lại trang hoặc kiểm tra danh sách lịch hẹn của bạn."
                  : "Không thể xác thực thông tin giao dịch thanh toán hoặc mã hóa đơn không tồn tại."}
              </p>
              <div className="success-actions">
                <Link to="/" className="btn btn-outline">
                  Về trang chủ
                </Link>
                {isFetchError ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      setLoading(true);
                      setFetchError(null);
                      checkStatus();
                    }}
                  >
                    Thử lại
                  </button>
                ) : (
                  <Link to="/patient/appointments" className="btn btn-primary">
                    Xem lịch hẹn của tôi
                  </Link>
                )}
              </div>
            </div>
          </div>
        </section>
        <Footer />
      </>
    );
  }

  // 2. Trạng thái đang tải lần đầu
  if (loading && !paymentData) {
    return (
      <>
        <Header />
        <section className="section booking-section">
          <div className="container">
            <div className="booking-success-card">
              <p className="booking-eyebrow">Cổng thanh toán VNPAY</p>
              <h1>Đang kiểm tra kết quả...</h1>
              <p className="success-message">
                Vui lòng đợi giây lát, hệ thống đang đồng bộ kết quả từ VNPAY.
              </p>
            </div>
          </div>
        </section>
        <Footer />
      </>
    );
  }

  const isPaid = paymentData?.payment_status === "PAID";
  const canRetry = Boolean(paymentData?.can_retry);

  // 3. Trạng thái ĐÃ THANH TOÁN THÀNH CÔNG
  if (isPaid) {
    const isMedicine = paymentData?.invoice_type === "MEDICINE_FEE";
    return (
      <>
        <Header />
        <section className="section booking-section">
          <div className="container">
            <div className="booking-success-card">
              <div className="success-icon" aria-hidden="true">
                ✓
              </div>
              <p className="booking-eyebrow">Cổng thanh toán VNPAY</p>
              <h1>
                {isMedicine
                  ? "Thanh toán đơn thuốc thành công"
                  : "Thanh toán thành công"}
              </h1>
              <p className="success-message">
                {isMedicine
                  ? "Giao dịch thanh toán tiền thuốc qua VNPAY đã được ghi nhận thành công."
                  : "Giao dịch thanh toán phí khám qua VNPAY đã được ghi nhận. Lịch hẹn của quý khách đã hoàn tất thủ tục thanh toán."}
              </p>

              {paymentData?.amount != null && (
                <div className="success-info">
                  <div className="success-row success-row--highlight">
                    <span>Số tiền đã thanh toán</span>
                    <strong>{paymentData.amount.toLocaleString("vi-VN")} đ</strong>
                  </div>
                </div>
              )}

              <div className="success-actions">
                <Link to="/" className="btn btn-outline">
                  Về trang chủ
                </Link>
                {paymentData?.clinical_order_id ? (
                  <Link to="/patient/clinical" className="btn btn-primary">
                    Xem phiếu cận lâm sàng
                  </Link>
                ) : paymentData?.appointment_id ? (
                  <Link
                    to={`/patient/appointments/${paymentData.appointment_id}`}
                    className="btn btn-primary"
                  >
                    Xem chi tiết lịch hẹn
                  </Link>
                ) : (
                  <Link to="/patient/appointments" className="btn btn-primary">
                    Xem danh sách lịch hẹn
                  </Link>
                )}
              </div>
            </div>
          </div>
        </section>
        <Footer />
      </>
    );
  }

  // 4. Trạng thái HẾT HẠN hoặc ĐÃ HỦY
  if (!canRetry) {
    return (
      <>
        <Header />
        <section className="section booking-section">
          <div className="container">
            <div className="booking-success-card">
              <div
                className="success-icon"
                style={{ backgroundColor: "#f59e0b", color: "#fff" }}
                aria-hidden="true"
              >
                !
              </div>
              <p className="booking-eyebrow">Cổng thanh toán VNPAY</p>
              <h1>Lịch hẹn đã hết hạn thanh toán</h1>
              <p className="success-message">
                Thời hạn thanh toán 10 phút đã kết thúc và lịch hẹn này đã tự động bị hủy để hoàn trả khung giờ khám.
              </p>
              <div className="success-actions">
                <Link to="/" className="btn btn-outline">
                  Về trang chủ
                </Link>
                <Link to="/doctors" className="btn btn-primary">
                  Đặt lịch khám mới
                </Link>
              </div>
            </div>
          </div>
        </section>
        <Footer />
      </>
    );
  }

  // 5. Trạng thái ĐANG CHỜ XÁC NHẬN / CHO PHÉP THANH TOÁN LẠI
  return (
    <>
      <Header />
      <section className="section booking-section">
        <div className="container">
          <div className="booking-success-card">
            <div
              className="success-icon"
              style={{ backgroundColor: "#3b82f6", color: "#fff" }}
              aria-hidden="true"
            >
              ⏱
            </div>
            <p className="booking-eyebrow">Cổng thanh toán VNPAY</p>
            <h1>Đang chờ VNPAY xác nhận</h1>
            <p className="success-message">
              Hệ thống đang chờ tín hiệu hoàn tất thanh toán từ cổng VNPAY. Nếu quý khách đã quét mã thành công, vui lòng giữ trang trong giây lát. Nếu chưa hoàn tất, quý khách có thể thực hiện thanh toán lại.
            </p>

            {pollingStopped && (
              <p className="success-message" role="status">
                Hệ thống đã dừng tự động kiểm tra sau 30 giây. Nếu quý khách vừa hoàn tất thanh toán, hãy bấm "Kiểm tra lại" để cập nhật kết quả mới nhất.
              </p>
            )}

            {paymentData?.amount != null && (
              <div className="success-info">
                <div className="success-row">
                  <span>Phí khám cần thanh toán</span>
                  <strong>{paymentData.amount.toLocaleString("vi-VN")} đ</strong>
                </div>
              </div>
            )}

            <div className="success-actions">
              <Link to="/patient/appointments" className="btn btn-outline">
                Xem lịch hẹn
              </Link>
              {pollingStopped && (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={handleRecheck}
                >
                  Kiểm tra lại
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleRetryPayment}
                disabled={retrying}
              >
                {retrying ? "Đang chuyển tiếp..." : "Thanh toán lại"}
              </button>
            </div>
          </div>
        </div>
      </section>
      <Footer />
    </>
  );
}

export default PaymentResult;
