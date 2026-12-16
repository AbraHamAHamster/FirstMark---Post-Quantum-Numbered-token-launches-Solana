import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function RegistrySearch({
  label,
  value,
  onSearch,
}: {
  label: string;
  value: string;
  onSearch: (q: string) => void;
}) {
  const [text, setText] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastSent = useRef(value);

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (value !== lastSent.current) {
      clearTimeout(timer.current);
      lastSent.current = value;
      setText(value);
    }
  }, [value]);

  function send(q: string) {
    clearTimeout(timer.current);
    lastSent.current = q.trim();
    onSearch(lastSent.current);
  }

  return (
    <label className="search">
      <Search size={16} aria-hidden="true" />
      <input
        type="search"
        aria-label={label}
        placeholder="Name, ticker, mint or #"
        maxLength={64}
        value={text}
        onChange={(e) => {
          const q = e.target.value;
          setText(q);
          clearTimeout(timer.current);
          if (!q) send(q);
          else timer.current = setTimeout(() => send(q), 300);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) send(text);
        }}
      />
    </label>
  );
}
