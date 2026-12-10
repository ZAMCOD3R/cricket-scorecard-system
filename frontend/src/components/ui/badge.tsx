import React from 'react';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'outline';
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  className = '',
  ...props
}) => {
  const variantStyles = {
    default:
      'bg-slate-800 text-slate-300 border border-slate-700/80',
    outline:
      'bg-transparent text-slate-300 border border-slate-700/80',
    success:
      'bg-emerald-950/40 text-emerald-400 border border-emerald-800/60',
    warning:
      'bg-amber-950/40 text-amber-400 border border-amber-800/60',
    danger:
      'bg-rose-950/40 text-rose-400 border border-rose-800/60',
    info:
      'bg-sky-950/40 text-sky-400 border border-sky-800/60',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-wide ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
};
