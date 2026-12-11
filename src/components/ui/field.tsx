import type { ReactNode, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Label({ htmlFor, children }: { htmlFor?: string; children: string }) {
  return (
    <label htmlFor={htmlFor} className="text-sm font-medium text-fg">
      {children}
    </label>
  );
}

export function TextArea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={cn(
        "min-h-32 w-full rounded-md border border-border bg-inset px-3 py-3 text-sm text-fg placeholder:text-subtle",
        className,
      )}
    />
  );
}

export function Panel({
  index,
  title,
  extra,
  children,
}: {
  index: string;
  title: string;
  extra?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-xl border border-border bg-surface p-4">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-subtle">{index}</p>
          <h2 className="text-lg font-medium tracking-tight text-fg">{title}</h2>
        </div>
        {extra}
      </div>
      {children}
    </section>
  );
}
