/** Đọc luồng thành từng khung đúng `size` byte (trả về danh sách mảnh, không chép lại). */
export function frameReader(stream, size) {
  const it = stream[Symbol.asyncIterator](); let rest = null;
  return async () => {
    const parts = []; let left = size;
    while (left) {
      if (!rest) { const { value, done } = await it.next(); if (done) throw new Error('clip hết khung'); rest = value; }
      const c = rest.length > left ? rest.subarray(0, left) : rest;
      rest = c.length < rest.length ? rest.subarray(left) : null; parts.push(c); left -= c.length;
    }
    return parts;
  };
}
