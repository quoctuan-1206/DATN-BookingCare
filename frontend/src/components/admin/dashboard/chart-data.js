export const ACTIVITY_RANGES = [
    { value: 7, label: "7 ngày" },
    { value: 30, label: "30 ngày" },
    { value: 90, label: "90 ngày" },
    { value: 365, label: "1 năm" },
];

const DAY_MS = 24 * 60 * 60 * 1000;

function pad(value) {
    return String(value).padStart(2, "0");
}

export function startOfLocalDay(date) {
    const result = new Date(date);
    result.setHours(0, 0, 0, 0);
    return result;
}

export function toDayKey(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
        date.getDate(),
    )}`;
}

export function parseWorkDate(value) {
    if (!value) return null;
    if (value instanceof Date) return value;

    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
    if (match) {
        return new Date(
            Number(match[1]),
            Number(match[2]) - 1,
            Number(match[3]),
        );
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Tạo các mốc thời gian cho biểu đồ. 7/30/90 ngày dùng mốc ngày,
 * 1 năm dùng mốc tháng để trục thời gian vẫn đọc được.
 */
export function buildBuckets(period) {
    const today = startOfLocalDay(new Date());

    if (period === 365) {
        const buckets = [];
        const anchor = new Date(today.getFullYear(), today.getMonth(), 1);

        for (let offset = 11; offset >= 0; offset -= 1) {
            const start = new Date(
                anchor.getFullYear(),
                anchor.getMonth() - offset,
                1,
            );
            const monthNumber = start.getMonth() + 1;
            buckets.push({
                key: `${start.getFullYear()}-${pad(monthNumber)}`,
                label: `T${monthNumber}`,
                fullLabel: `Tháng ${monthNumber}/${start.getFullYear()}`,
                monthly: true,
            });
        }

        return buckets;
    }

    const buckets = [];
    for (let offset = period - 1; offset >= 0; offset -= 1) {
        const day = new Date(today.getTime() - offset * DAY_MS);
        buckets.push({
            key: toDayKey(day),
            label: `${pad(day.getDate())}/${pad(day.getMonth() + 1)}`,
            fullLabel: day.toLocaleDateString("vi-VN", {
                weekday: "long",
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
            }),
            monthly: false,
        });
    }

    return buckets;
}

export function countByBuckets(records, getDate, buckets) {
    const counts = new Array(buckets.length).fill(0);
    const monthly = Boolean(buckets[0]?.monthly);
    const indexByKey = new Map(
        buckets.map((bucket, index) => [bucket.key, index]),
    );

    for (const record of records) {
        const date = getDate(record);
        if (!date || Number.isNaN(date.getTime())) continue;

        const key = monthly
            ? `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
            : toDayKey(date);
        const index = indexByKey.get(key);

        if (index !== undefined) counts[index] += 1;
    }

    return counts;
}

/**
 * API chỉ trả tối đa 100 bản ghi mỗi trang. Tải thêm tối đa `maxPages`
 * trang để biểu đồ có dữ liệu thật cho khoảng thời gian đã chọn.
 */
export async function fetchAllPages(fetcher, maxPages = 8) {
    const first = await fetcher(1);
    const items = Array.isArray(first?.data) ? [...first.data] : [];
    const totalPages = Math.max(1, first?.pagination?.total_pages || 1);
    const pagesToLoad = Math.min(totalPages, Math.max(1, maxPages));

    if (pagesToLoad > 1) {
        const requests = Array.from({ length: pagesToLoad - 1 }, (_, index) =>
            fetcher(index + 2),
        );
        const responses = await Promise.all(requests);
        responses.forEach((response) => {
            if (Array.isArray(response?.data)) items.push(...response.data);
        });
    }

    return {
        items,
        total: first?.pagination?.total ?? items.length,
        truncated: totalPages > pagesToLoad,
    };
}

export function buildYAxis(maxValue) {
    const safe = Math.max(1, Number(maxValue) || 1);
    const roughStep = safe / 4;
    const magnitude = 10 ** Math.floor(Math.log10(roughStep));
    const candidates = [1, 2, 3, 4, 5, 10].map(
        (value) => value * magnitude,
    );
    const chosen =
        candidates.find((step) => safe / step <= 5) ??
        magnitude * 10;
    const step = Math.max(1, Math.ceil(chosen));
    const yMax = Math.max(step, Math.ceil(safe / step) * step);
    const ticks = [];

    for (let value = 0; value <= yMax; value += step) {
        ticks.push(value);
    }

    return { yMax, ticks };
}
