import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className = '', ...props }, ref) => (
    <input
      ref={ref}
      className={`flex min-h-[44px] w-full rounded-[10px] border border-white/12 bg-[#0D111A] px-3 py-2 text-sm text-[#F4F6FA] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#A5B4FC] focus:border-[#818CF8] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    />
  )
);
Input.displayName = 'Input';
