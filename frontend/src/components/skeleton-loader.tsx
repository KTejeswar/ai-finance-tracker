import React from 'react';

interface SkeletonLoaderProps extends React.HTMLAttributes<HTMLDivElement> {
  height?: number;
}

export const SkeletonLoader = React.forwardRef<HTMLDivElement, SkeletonLoaderProps>(
  ({ height = 4, className = '', ...props }, ref) => (
    <div
      ref={ref}
      className={`animate-pulse bg-gray-300 dark:bg-gray-700 rounded h-${height} ${className}`}
      {...props}
    />
  )
);
SkeletonLoader.displayName = 'SkeletonLoader';
