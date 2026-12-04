export default function Divider({ children = "or" }: { children?: string }) {
  return (
    <div
      className="flex items-center gap-3 text-xs font-medium uppercase tracking-wide text-slate-600"
      role="separator"
    >
      <span className="h-px flex-1 bg-slate-200" />
      {children}
      <span className="h-px flex-1 bg-slate-200" />
    </div>
  );
}
