export default function TermLabel({
  viewBox,
  value,
}: {
  viewBox?: { x?: number };
  value?: string;
}) {
  if (viewBox?.x == null || !value) return null;
  return (
    <text x={viewBox.x + 4} y={14} fill="var(--text-muted)" fontSize="10" className="end-label">
      {value}
    </text>
  );
}
