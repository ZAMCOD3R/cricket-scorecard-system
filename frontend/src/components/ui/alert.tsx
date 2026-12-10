import React from 'react';

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  type?: 'info' | 'success' | 'warning' | 'error';
  title?: string;
}

export const Alert: React.FC<AlertProps> = ({
  children,
  type = 'info',
  title,
  className = '',
  ...props
}) => {
  const typeStyles = {
    info: 'bg-sky-50 border-sky-300 text-sky-800 dark:bg-sky-950/40 dark:border-sky-800 dark:text-sky-300',
    success: 'bg-emerald-50 border-emerald-300 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300',
    warning: 'bg-amber-50 border-amber-300 text-amber-800 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300',
    error: 'bg-red-50 border-red-300 text-red-800 dark:bg-red-950/40 dark:border-red-800 dark:text-red-300',
  };

  return (
    <div
      className={`rounded-md border p-4 text-sm ${typeStyles[type]} ${className}`}
      role="alert"
      {...props}
    >
      {title && <h4 className="font-semibold mb-1">{title}</h4>}
      <div>{children}</div>
    </div>
  );
};
