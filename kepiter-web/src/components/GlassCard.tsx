import { ReactNode, HTMLAttributes } from 'react';

interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  className?: string;
  hover?: boolean;
}

export function GlassCard({ children, className = '', hover = false, ...props }: GlassCardProps) {
  return (
    <div
      className={`backdrop-blur-xl bg-glass-bg border border-glass-border rounded-lg shadow-lg shadow-primary/5 ${hover ? 'hover:border-primary/50 hover:shadow-primary/10 transition-all duration-300' : ''} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
