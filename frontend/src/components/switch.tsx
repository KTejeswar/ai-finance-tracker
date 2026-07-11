import React from 'react';

interface SwitchProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  onCheckedChange?: (checked: boolean) => void;
}

export const Switch = React.forwardRef<HTMLInputElement, SwitchProps>(
  ({ className = '', onCheckedChange, ...props }, ref) => (
    <input
      type="checkbox"
      ref={ref}
      className={`h-6 w-11 appearance-none rounded-full bg-gray-300 cursor-pointer transition-colors checked:bg-indigo-650 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 ${className}`}
      onChange={(e) => onCheckedChange && onCheckedChange(e.target.checked)}
      {...props}
    />
  )
);
Switch.displayName = 'Switch';
