"use client";

type SearchBoxProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
};

export default function SearchBox({
  label,
  value,
  onChange,
  placeholder,
}: SearchBoxProps) {
  return (
    <div role="search" className="min-w-0 flex-1">
      <label htmlFor="search-box" className="sr-only">
        {label}
      </label>
      <input
        id="search-box"
        type="search"
        value={value}
        maxLength={100}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-700 sm:text-sm"
      />
    </div>
  );
}
