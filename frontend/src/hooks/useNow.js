import { useEffect, useState } from "react";

/**
 * Cung cấp mốc thời gian hiện tại cho phần hiển thị (ví dụ: hạn thanh toán).
 *
 * `Date.now()` là hàm không thuần khiết nên không được gọi trong render.
 * Hook này chốt mốc thời gian sau khi component commit và làm mới theo chu kỳ,
 * nhờ đó trạng thái hết hạn vẫn cập nhật theo thời gian mà render vẫn ổn định.
 *
 * @param {number} [intervalMs=30000] Chu kỳ làm mới (ms)
 * @returns {number} Mốc hiện tại (ms), hoặc 0 khi chưa chốt được mốc
 */
export default function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(0);

  useEffect(() => {
    let timeoutId = null;
    const tick = () => setNow(Date.now());

    // Chốt mốc ngay sau khi commit. Dùng timeout để setState không chạy
    // đồng bộ trong thân effect.
    timeoutId = window.setTimeout(tick, 0);
    const intervalId = window.setInterval(tick, intervalMs);

    return () => {
      window.clearTimeout(timeoutId);
      window.clearInterval(intervalId);
    };
  }, [intervalMs]);

  return now;
}
