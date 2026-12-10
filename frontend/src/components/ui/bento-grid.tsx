import React from 'react';

export interface BentoGridProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  columns?: 1 | 2 | 3 | 4 | 6 | 12;
  gap?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const BentoGrid: React.FC<BentoGridProps> = ({
  children,
  columns = 12,
  gap = 'md',
  className = '',
  ...props
}) => {
  const gapClass = {
    sm: 'gap-3',
    md: 'gap-4 lg:gap-5',
    lg: 'gap-5 lg:gap-6',
  }[gap];

  const gridClass =
    columns === 12
      ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12'
      : columns === 4
      ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
      : columns === 3
      ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
      : columns === 2
      ? 'grid grid-cols-1 md:grid-cols-2'
      : 'grid grid-cols-1';

  return (
    <div className={`${gridClass} ${gapClass} auto-rows-auto ${className}`} {...props}>
      {children}
    </div>
  );
};

export interface BentoCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  colSpan?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
  mdColSpan?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
  smColSpan?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
  rowSpan?: 1 | 2 | 3;
  variant?: 'default' | 'inset' | 'featured' | 'ghost';
  interactive?: boolean;
  className?: string;
}

const colSpanMap: Record<number, string> = {
  1: 'lg:col-span-1',
  2: 'lg:col-span-2',
  3: 'lg:col-span-3',
  4: 'lg:col-span-4',
  5: 'lg:col-span-5',
  6: 'lg:col-span-6',
  7: 'lg:col-span-7',
  8: 'lg:col-span-8',
  9: 'lg:col-span-9',
  10: 'lg:col-span-10',
  11: 'lg:col-span-11',
  12: 'lg:col-span-12',
};

const mdColSpanMap: Record<number, string> = {
  1: 'md:col-span-1',
  2: 'md:col-span-2',
  3: 'md:col-span-3',
  4: 'md:col-span-4',
  5: 'md:col-span-5',
  6: 'md:col-span-6',
  7: 'md:col-span-7',
  8: 'md:col-span-8',
  9: 'md:col-span-9',
  10: 'md:col-span-10',
  11: 'md:col-span-11',
  12: 'md:col-span-12',
};

const smColSpanMap: Record<number, string> = {
  1: 'sm:col-span-1',
  2: 'sm:col-span-2',
  3: 'sm:col-span-3',
  4: 'sm:col-span-4',
  5: 'sm:col-span-5',
  6: 'sm:col-span-6',
  7: 'sm:col-span-7',
  8: 'sm:col-span-8',
  9: 'sm:col-span-9',
  10: 'sm:col-span-10',
  11: 'sm:col-span-11',
  12: 'sm:col-span-12',
};

const rowSpanMap: Record<number, string> = {
  1: 'row-span-1',
  2: 'row-span-2',
  3: 'row-span-3',
};

export const BentoCard: React.FC<BentoCardProps> = ({
  children,
  colSpan,
  mdColSpan,
  smColSpan,
  rowSpan,
  variant = 'default',
  interactive = false,
  className = '',
  ...props
}) => {
  const variantStyles = {
    default:
      'bg-white dark:bg-[#111c2d] border border-slate-200/90 dark:border-[#26364d] shadow-[0_1px_3px_0_rgba(0,0,0,0.03)]',
    inset:
      'bg-slate-50/90 dark:bg-[#17253a] border border-slate-200/80 dark:border-[#26364d]',
    featured:
      'bg-gradient-to-br from-white via-blue-50/30 to-white dark:from-[#111c2d] dark:via-[#132238] dark:to-[#111c2d] border border-blue-200 dark:border-blue-900/60 shadow-xs ring-1 ring-blue-500/10',
    ghost:
      'bg-transparent border border-dashed border-slate-300 dark:border-[#26364d]',
  }[variant];

  const interactiveStyles = interactive
    ? 'hover:border-blue-500/40 hover:-translate-y-0.5 hover:shadow-xs cursor-pointer'
    : '';

  return (
    <div
      className={`rounded-2xl transition-all duration-200 relative overflow-hidden flex flex-col ${variantStyles} ${interactiveStyles} ${
        colSpan ? (colSpanMap[colSpan] || '') : ''
      } ${mdColSpan ? mdColSpanMap[mdColSpan] : ''} ${
        smColSpan ? smColSpanMap[smColSpan] : ''
      } ${rowSpan ? (rowSpanMap[rowSpan] || '') : ''} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export interface BentoCardHeaderProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  badge?: React.ReactNode;
  tag?: string;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export const BentoCardHeader: React.FC<BentoCardHeaderProps> = ({
  badge,
  tag,
  title,
  subtitle,
  action,
  className = '',
  children,
  ...props
}) => {
  return (
    <div
      className={`p-5 pb-3 border-b border-slate-100 dark:border-[#1a293e] flex items-start justify-between gap-3 ${className}`}
      {...props}
    >
      <div className="min-w-0 flex-1">
        {(tag || badge) && (
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            {tag && (
              <span className="text-[9px] font-extrabold tracking-wider uppercase px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300">
                {tag}
              </span>
            )}
            {badge}
          </div>
        )}
        {title && (
          <h3 className="text-base font-bold text-slate-900 dark:text-[#f0f5fc] tracking-tight truncate">
            {title}
          </h3>
        )}
        {subtitle && (
          <p className="text-xs text-slate-500 dark:text-[#91a2b9] mt-0.5 line-clamp-1">
            {subtitle}
          </p>
        )}
        {children}
      </div>
      {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
    </div>
  );
};

export interface BentoCardContentProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
}

export const BentoCardContent: React.FC<BentoCardContentProps> = ({
  children,
  className = '',
  ...props
}) => {
  return (
    <div className={`p-5 flex-1 ${className}`} {...props}>
      {children}
    </div>
  );
};

export interface BentoMetricCardProps extends React.HTMLAttributes<HTMLDivElement> {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  trend?: string;
  trendPositive?: boolean;
  statusDot?: boolean;
  hint?: string;
  colSpan?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
  smColSpan?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
  onClick?: () => void;
  className?: string;
}

export const BentoMetricCard: React.FC<BentoMetricCardProps> = ({
  label,
  value,
  icon,
  trend,
  trendPositive = true,
  statusDot = false,
  hint,
  colSpan,
  smColSpan,
  onClick,
  className = '',
  ...props
}) => {
  return (
    <BentoCard
      colSpan={colSpan}
      smColSpan={smColSpan}
      interactive={Boolean(onClick)}
      onClick={onClick}
      className={`p-4 sm:p-5 flex flex-col justify-between ${className}`}
      {...props}
    >
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#91a2b9] gap-2">
        <span className="font-semibold truncate">{label}</span>
        {icon && (
          <span className="text-base text-slate-400 dark:text-blue-400 shrink-0">
            {icon}
          </span>
        )}
      </div>

      <div className="my-2.5">
        <div className="text-3xl font-black text-slate-900 dark:text-[#f0f5fc] tracking-tight tabular-nums">
          {value}
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-[#91a2b9] gap-2">
        {hint && <span className="truncate">{hint}</span>}
        {statusDot && (
          <span className="flex items-center gap-1.5 text-emerald-600 dark:text-[#44d6a0] font-bold shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse-dot" />
            Live
          </span>
        )}
        {trend && (
          <span
            className={`font-bold shrink-0 ${
              trendPositive
                ? 'text-emerald-600 dark:text-[#44d6a0]'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {trend}
          </span>
        )}
      </div>
    </BentoCard>
  );
};
