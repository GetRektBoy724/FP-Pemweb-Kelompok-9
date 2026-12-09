import { useEffect, useState } from "react";

// Debounce nilai (mis. kata kunci pencarian): nilai hanya diperbarui setelah
// jeda, supaya fetch tidak berbunyi per ketikan. Input tetap responsif —
// nilai instan tetap dipakai untuk render, nilai debounced untuk efek/fetch.
export function useDebouncedValue(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
