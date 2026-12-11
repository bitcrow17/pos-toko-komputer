interface ComplaintBadgeProps {
  className?: string;
  label?: string;
}

export default function ComplaintBadge({
  className = "",
  label = "KOMPLAIN",
}: ComplaintBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border border-red-300 bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-800 tracking-wide ${className}`.trim()}
    >
      <span aria-hidden>⚠️</span>
      <span>{label}</span>
    </span>
  );
}
