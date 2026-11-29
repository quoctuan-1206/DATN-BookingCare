import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
    ChartLine,
    CircleAlert,
    Inbox,
    RefreshCw,
    Table2,
} from "lucide-react";
import appointmentService from "../../../services/appointment.service";
import userService from "../../../services/user.service";
import { getApiErrorMessage } from "../../../api/axios";
import {
    ACTIVITY_RANGES,
    buildBuckets,
    buildYAxis,
    countByBuckets,
    fetchAllPages,
    parseWorkDate,
} from "./chart-data";

const APPOINTMENT_MAX_PAGES = 8;
const PATIENT_MAX_PAGES = 10;

function buildLinePath(points) {
    if (points.length === 0) return "";
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

    const count = points.length;
    const slopes = [];
    const tangents = new Array(count);

    for (let index = 0; index < count - 1; index += 1) {
        const dx = points[index + 1].x - points[index].x;
        const dy = points[index + 1].y - points[index].y;
        slopes[index] = dy / dx;
    }

    tangents[0] = slopes[0];
    tangents[count - 1] = slopes[count - 2];

    for (let index = 1; index < count - 1; index += 1) {
        tangents[index] = (slopes[index - 1] + slopes[index]) / 2;
    }

    // Giữ đường cong trong biên dữ liệu, tránh vượt xuống dưới 0.
    for (let index = 0; index < count - 1; index += 1) {
        if (slopes[index] === 0) {
            tangents[index] = 0;
            tangents[index + 1] = 0;
            continue;
        }

        const alpha = tangents[index] / slopes[index];
        const beta = tangents[index + 1] / slopes[index];
        const length = Math.hypot(alpha, beta);

        if (length > 3) {
            const scale = 3 / length;
            tangents[index] = scale * alpha * slopes[index];
            tangents[index + 1] = scale * beta * slopes[index];
        }
    }

    let path = `M ${points[0].x} ${points[0].y}`;

    for (let index = 0; index < count - 1; index += 1) {
        const current = points[index];
        const next = points[index + 1];
        const dx = next.x - current.x;
        const control1X = current.x + dx / 3;
        const control1Y = current.y + (tangents[index] * dx) / 3;
        const control2X = next.x - dx / 3;
        const control2Y = next.y - (tangents[index + 1] * dx) / 3;

        path += ` C ${control1X} ${control1Y}, ${control2X} ${control2Y}, ${next.x} ${next.y}`;
    }

    return path;
}

function buildAreaPath(points, baseline) {
    if (points.length === 0) return "";

    const line = buildLinePath(points);
    const first = points[0];
    const last = points[points.length - 1];

    return `${line} L ${last.x} ${baseline} L ${first.x} ${baseline} Z`;
}

function formatNumber(value) {
    return Number(value || 0).toLocaleString("vi-VN");
}

function OverviewChart() {
    const [range, setRange] = useState(7);
    const [status, setStatus] = useState("loading");
    const [errorMessage, setErrorMessage] = useState("");
    const [data, setData] = useState({
        appointments: [],
        patients: [],
        truncated: false,
    });
    const [reloadKey, setReloadKey] = useState(0);
    const [activeIndex, setActiveIndex] = useState(null);
    const [showTable, setShowTable] = useState(false);
    const [plotWidth, setPlotWidth] = useState(880);

    const plotRef = useRef(null);
    const cacheRef = useRef(new Map());
    const gradientId = useId().replace(/:/g, "");

    const buckets = useMemo(() => buildBuckets(range), [range]);

    useEffect(() => {
        let alive = true;

        const load = async () => {
            if (reloadKey === 0 && cacheRef.current.has(range)) {
                setData(cacheRef.current.get(range));
                setStatus("success");
                setErrorMessage("");
                return;
            }

            setStatus("loading");
            setErrorMessage("");

            const [appointmentResult, patientResult] = await Promise.all([
                fetchAllPages(
                    (page) =>
                        appointmentService.getAppointments({
                            page,
                            limit: 100,
                        }),
                    APPOINTMENT_MAX_PAGES,
                ),
                fetchAllPages(
                    (page) =>
                        userService.getUsers({
                            role: "Patient",
                            page,
                            limit: 100,
                        }),
                    PATIENT_MAX_PAGES,
                ),
            ]);

            if (!alive) return;

            const nextData = {
                appointments: appointmentResult.items,
                patients: patientResult.items,
                truncated:
                    appointmentResult.truncated || patientResult.truncated,
            };

            cacheRef.current.set(range, nextData);
            setData(nextData);
            setStatus("success");
        };

        load().catch((error) => {
            if (!alive) return;
            setStatus("error");
            setErrorMessage(
                getApiErrorMessage(
                    error,
                    "Không tải được dữ liệu thống kê hoạt động.",
                ),
            );
        });

        return () => {
            alive = false;
        };
    }, [range, reloadKey]);

    useEffect(() => {
        const element = plotRef.current;
        if (!element) return undefined;

        const updateWidth = () => {
            setPlotWidth(Math.max(260, Math.floor(element.clientWidth)));
        };

        updateWidth();

        if (typeof ResizeObserver === "undefined") {
            window.addEventListener("resize", updateWidth);
            return () => window.removeEventListener("resize", updateWidth);
        }

        const observer = new ResizeObserver(updateWidth);
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    const appointmentCounts = useMemo(
        () =>
            countByBuckets(
                data.appointments,
                (appointment) => parseWorkDate(appointment.work_date),
                buckets,
            ),
        [data.appointments, buckets],
    );

    const patientCounts = useMemo(
        () =>
            countByBuckets(
                data.patients,
                (patient) => parseWorkDate(patient.created_at),
                buckets,
            ),
        [data.patients, buckets],
    );

    const appointmentTotal = appointmentCounts.reduce(
        (sum, value) => sum + value,
        0,
    );
    const patientTotal = patientCounts.reduce((sum, value) => sum + value, 0);
    const hasData = appointmentTotal + patientTotal > 0;

    const height = plotWidth < 640 ? 300 : 342;
    const margin = {
        top: 18,
        right: 18,
        bottom: 38,
        left: plotWidth < 480 ? 38 : 48,
    };
    const innerWidth = Math.max(10, plotWidth - margin.left - margin.right);
    const innerHeight = Math.max(10, height - margin.top - margin.bottom);

    const yAxis = useMemo(
        () =>
            buildYAxis(
                Math.max(...appointmentCounts, ...patientCounts, 1),
            ),
        [appointmentCounts, patientCounts],
    );
    const yScaleMax = yAxis.yMax;
    const gridValues = yAxis.ticks;
    const xAt = (index) => {
        if (buckets.length <= 1) return margin.left + innerWidth / 2;
        return margin.left + (index / (buckets.length - 1)) * innerWidth;
    };
    const yAt = (value) =>
        margin.top + innerHeight - (value / yScaleMax) * innerHeight;

    const appointmentPoints = useMemo(
        () =>
            appointmentCounts.map((value, index) => ({
                x: xAt(index),
                y: yAt(value),
                value,
                index,
            })),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [appointmentCounts, plotWidth, yScaleMax, buckets.length],
    );

    const patientPoints = useMemo(
        () =>
            patientCounts.map((value, index) => ({
                x: xAt(index),
                y: yAt(value),
                value,
                index,
            })),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [patientCounts, plotWidth, yScaleMax, buckets.length],
    );

    const labelStep =
        buckets.length === 12
            ? plotWidth < 640
                ? 2
                : 1
            : Math.max(1, Math.ceil(buckets.length / 7));
    const activeBucket =
        activeIndex === null ? null : buckets[activeIndex] || null;
    const activeAppointment =
        activeIndex === null ? 0 : appointmentCounts[activeIndex] || 0;
    const activePatient =
        activeIndex === null ? 0 : patientCounts[activeIndex] || 0;

    const handleMove = (event) => {
        if (!hasData || buckets.length === 0) return;

        const rect = event.currentTarget.getBoundingClientRect();
        const pointerX = event.clientX - rect.left - margin.left;
        const ratio = Math.min(1, Math.max(0, pointerX / innerWidth));
        const index =
            buckets.length === 1
                ? 0
                : Math.round(ratio * (buckets.length - 1));

        setActiveIndex(index);
    };

    const handleKeyDown = (event) => {
        if (!hasData) return;

        if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
            event.preventDefault();
            setActiveIndex((current) => {
                const base = current === null ? buckets.length - 1 : current;
                if (event.key === "ArrowRight") {
                    return Math.min(buckets.length - 1, base + 1);
                }
                return Math.max(0, base - 1);
            });
        }

        if (event.key === "Home") {
            event.preventDefault();
            setActiveIndex(0);
        }

        if (event.key === "End") {
            event.preventDefault();
            setActiveIndex(buckets.length - 1);
        }
    };

    const tooltipLeft = activeIndex === null ? 0 : xAt(activeIndex);
    const tooltipTop =
        activeIndex === null
            ? 0
            : Math.min(
                  appointmentPoints[activeIndex]?.y ?? innerHeight,
                  patientPoints[activeIndex]?.y ?? innerHeight,
              );
    const clampedTooltipLeft = Math.min(
        Math.max(tooltipLeft, 84),
        Math.max(84, plotWidth - 84),
    );

    return (
        <section className="mda-card mda-activity" aria-labelledby="activity-title">
            <div className="mda-card-head mda-activity-head">
                <div className="mda-title-wrap">
                    <span className="mda-title-icon mda-tone-blue">
                        <ChartLine size={18} aria-hidden="true" />
                    </span>
                    <div>
                        <h2 id="activity-title">Thống kê hoạt động</h2>
                        <p>
                            Lịch hẹn và bệnh nhân mới theo khoảng thời gian đã
                            chọn
                        </p>
                    </div>
                </div>

                <div
                    className="mda-range"
                    role="group"
                    aria-label="Khoảng thời gian thống kê"
                >
                    {ACTIVITY_RANGES.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            className={
                                range === option.value ? "is-active" : ""
                            }
                            aria-pressed={range === option.value}
                            onClick={() => {
                                setRange(option.value);
                                setActiveIndex(null);
                            }}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="mda-chart-legend">
                <span className="mda-legend-item">
                    <span
                        className="mda-legend-line mda-legend-line--appointment"
                        aria-hidden="true"
                    />
                    Lịch hẹn
                    <strong>{formatNumber(appointmentTotal)}</strong>
                </span>
                <span className="mda-legend-item">
                    <span
                        className="mda-legend-line mda-legend-line--patient"
                        aria-hidden="true"
                    />
                    Bệnh nhân mới
                    <strong>{formatNumber(patientTotal)}</strong>
                </span>
            </div>

            <div
                className="mda-chart-plot"
                ref={plotRef}
                tabIndex={hasData ? 0 : -1}
                role="group"
                aria-label="Biểu đồ hoạt động. Dùng phím trái và phải để xem giá trị từng mốc thời gian."
                onKeyDown={handleKeyDown}
                onFocus={() => {
                    if (hasData && activeIndex === null) {
                        setActiveIndex(buckets.length - 1);
                    }
                }}
                onBlur={() => setActiveIndex(null)}
            >
                {status === "loading" && (
                    <div className="mda-chart-skeleton" aria-busy="true">
                        <span className="mda-chart-skeleton-line mda-chart-skeleton-line--1" />
                        <span className="mda-chart-skeleton-line mda-chart-skeleton-line--2" />
                        <span className="mda-chart-skeleton-line mda-chart-skeleton-line--3" />
                        <span className="sr-only">
                            Đang tải dữ liệu biểu đồ
                        </span>
                    </div>
                )}

                {status === "error" && (
                    <div className="mda-chart-state" role="alert">
                        <CircleAlert size={24} aria-hidden="true" />
                        <p>{errorMessage}</p>
                        <button
                            type="button"
                            className="mda-inline-btn"
                            onClick={() => {
                                cacheRef.current.delete(range);
                                setReloadKey((key) => key + 1);
                            }}
                        >
                            <RefreshCw size={14} aria-hidden="true" />
                            Thử lại
                        </button>
                    </div>
                )}

                {status === "success" && !hasData && (
                    <div className="mda-chart-state">
                        <Inbox size={24} aria-hidden="true" />
                        <p>Chưa có dữ liệu trong khoảng thời gian này.</p>
                        <small>
                            Hãy thử chọn 30 ngày, 90 ngày hoặc 1 năm để xem
                            thêm dữ liệu.
                        </small>
                    </div>
                )}

                {status === "success" && hasData && (
                    <>
                        <svg
                            className="mda-chart-svg"
                            width={plotWidth}
                            height={height}
                            viewBox={`0 0 ${plotWidth} ${height}`}
                            role="presentation"
                            onMouseMove={handleMove}
                            onMouseLeave={() => setActiveIndex(null)}
                        >
                            <defs>
                                <linearGradient
                                    id={`${gradientId}-appointment-fill`}
                                    x1="0"
                                    y1="0"
                                    x2="0"
                                    y2="1"
                                >
                                    <stop
                                        offset="0%"
                                        stopColor="#2563eb"
                                        stopOpacity="0.18"
                                    />
                                    <stop
                                        offset="100%"
                                        stopColor="#2563eb"
                                        stopOpacity="0"
                                    />
                                </linearGradient>
                                <linearGradient
                                    id={`${gradientId}-patient-fill`}
                                    x1="0"
                                    y1="0"
                                    x2="0"
                                    y2="1"
                                >
                                    <stop
                                        offset="0%"
                                        stopColor="#0d9488"
                                        stopOpacity="0.14"
                                    />
                                    <stop
                                        offset="100%"
                                        stopColor="#0d9488"
                                        stopOpacity="0"
                                    />
                                </linearGradient>
                            </defs>

                            {gridValues.map((value) => (
                                <g key={value}>
                                    <line
                                        x1={margin.left}
                                        x2={plotWidth - margin.right}
                                        y1={yAt(value)}
                                        y2={yAt(value)}
                                        className="mda-chart-grid"
                                    />
                                    <text
                                        x={margin.left - 10}
                                        y={yAt(value) + 4}
                                        textAnchor="end"
                                        className="mda-chart-axis-label"
                                    >
                                        {formatNumber(value)}
                                    </text>
                                </g>
                            ))}

                            {buckets.map((bucket, index) => {
                                const showLabel =
                                    index % labelStep === 0 ||
                                    index === buckets.length - 1;
                                if (!showLabel) return null;

                                return (
                                    <text
                                        key={bucket.key}
                                        x={xAt(index)}
                                        y={height - 12}
                                        textAnchor={
                                            index === 0
                                                ? "start"
                                                : index === buckets.length - 1
                                                  ? "end"
                                                  : "middle"
                                        }
                                        className="mda-chart-axis-label"
                                    >
                                        {bucket.label}
                                    </text>
                                );
                            })}

                            <path
                                d={buildAreaPath(
                                    appointmentPoints,
                                    margin.top + innerHeight,
                                )}
                                fill={`url(#${gradientId}-appointment-fill)`}
                            />
                            <path
                                d={buildAreaPath(
                                    patientPoints,
                                    margin.top + innerHeight,
                                )}
                                fill={`url(#${gradientId}-patient-fill)`}
                            />

                            <path
                                d={buildLinePath(appointmentPoints)}
                                className="mda-chart-line mda-chart-line--appointment"
                            />
                            <path
                                d={buildLinePath(patientPoints)}
                                className="mda-chart-line mda-chart-line--patient"
                            />

                            {activeIndex !== null && (
                                <g className="mda-chart-guide">
                                    <line
                                        x1={xAt(activeIndex)}
                                        x2={xAt(activeIndex)}
                                        y1={margin.top}
                                        y2={margin.top + innerHeight}
                                    />
                                    <circle
                                        cx={xAt(activeIndex)}
                                        cy={
                                            appointmentPoints[activeIndex]?.y ??
                                            0
                                        }
                                        r="4.5"
                                        className="mda-chart-point mda-chart-point--appointment"
                                    />
                                    <circle
                                        cx={xAt(activeIndex)}
                                        cy={patientPoints[activeIndex]?.y ?? 0}
                                        r="4.5"
                                        className="mda-chart-point mda-chart-point--patient"
                                    />
                                </g>
                            )}
                        </svg>

                        {activeBucket && (
                            <div
                                className="mda-chart-tooltip"
                                style={{
                                    left: `${clampedTooltipLeft}px`,
                                    top: `${Math.max(34, tooltipTop - 12)}px`,
                                }}
                                aria-hidden="true"
                            >
                                <strong>{activeBucket.fullLabel}</strong>
                                <span>
                                    <i className="mda-tooltip-dot mda-tooltip-dot--appointment" />
                                    Lịch hẹn
                                    <b>{formatNumber(activeAppointment)}</b>
                                </span>
                                <span>
                                    <i className="mda-tooltip-dot mda-tooltip-dot--patient" />
                                    Bệnh nhân mới
                                    <b>{formatNumber(activePatient)}</b>
                                </span>
                            </div>
                        )}
                    </>
                )}
            </div>

            <div className="mda-chart-footer">
                <p>
                    {data.truncated
                        ? "Một phần dữ liệu cũ vượt giới hạn phân trang của API chưa được tính vào biểu đồ."
                        : "Dữ liệu được tổng hợp trực tiếp từ lịch hẹn và tài khoản bệnh nhân."}
                </p>
                <button
                    type="button"
                    className="mda-table-toggle"
                    aria-expanded={showTable}
                    onClick={() => setShowTable((current) => !current)}
                >
                    <Table2 size={15} aria-hidden="true" />
                    {showTable ? "Ẩn bảng số liệu" : "Xem dạng bảng"}
                </button>
            </div>

            <div className={showTable ? "mda-chart-table-wrap" : "sr-only"}>
                <table className="mda-chart-table">
                    <caption>
                        Số liệu lịch hẹn và bệnh nhân mới theo{" "}
                        {range === 365 ? "tháng" : "ngày"}
                    </caption>
                    <thead>
                        <tr>
                            <th scope="col">Thời gian</th>
                            <th scope="col">Lịch hẹn</th>
                            <th scope="col">Bệnh nhân mới</th>
                        </tr>
                    </thead>
                    <tbody>
                        {buckets.map((bucket, index) => (
                            <tr key={bucket.key}>
                                <th scope="row">{bucket.fullLabel}</th>
                                <td>{formatNumber(appointmentCounts[index])}</td>
                                <td>{formatNumber(patientCounts[index])}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}

export default OverviewChart;
