import React from 'react';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {}

export const Select = ({ children, ...props }: any) => {
  const [open, setOpen] = React.useState(false);
  return <>{children}</>;
};

export const SelectTrigger = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { asChild?: boolean; value?: string }
>(({ className = '', value = '', ...props }, ref) => (
  <button
    ref={ref}
    className={`flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50 text-slate-800 ${className}`}
    {...props}
  >
    <span className="flex-1 text-left">{value}</span>
  </button>
));
SelectTrigger.displayName = 'SelectTrigger';

export const SelectValue = ({ placeholder = 'Select...' }: { placeholder?: string }) => (
  <span>{placeholder}</span>
);

export const SelectContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className = '', ...props }, ref) => (
  <div
    ref={ref}
    className={`absolute top-full left-0 right-0 z-50 border border-gray-300 bg-white rounded-md shadow-lg text-slate-800 ${className}`}
    {...props}
  />
));
SelectContent.displayName = 'SelectContent';

export const SelectItem = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { value?: string }
>(({ className = '', ...props }, ref) => (
  <div
    ref={ref}
    className={`px-3 py-2 cursor-pointer hover:bg-slate-100 text-slate-700 ${className}`}
    {...props}
  />
));
SelectItem.displayName = 'SelectItem';
