import React from 'react';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ 
  size = 'md', 
  className = '' 
}) => {
  const sizeClasses = {
    sm: 'w-4 h-4 border-2',
    md: 'w-8 h-8 border-3',
    lg: 'w-12 h-12 border-4'
  };

  return (
    <div className={`inline-block ${sizeClasses[size]} border-current border-t-transparent rounded-full animate-spin ${className}`} role="status">
      <span className="sr-only">Loading...</span>
    </div>
  );
};

interface SkeletonProps {
  className?: string;
  count?: number;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className = '', count = 1 }) => {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className={`skeleton h-4 mb-2 ${className}`} />
      ))}
    </>
  );
};

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  trend,
  trendValue,
  className = ''
}) => {
  const trendColors = {
    up: 'text-green-600 dark:text-green-400',
    down: 'text-red-600 dark:text-red-400',
    neutral: 'text-gray-600 dark:text-gray-400'
  };

  const trendIcons = {
    up: '↑',
    down: '↓',
    neutral: '→'
  };

  return (
    <div className={`stat-card ${className}`}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-1">
            {title}
          </p>
          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            {value}
          </p>
          {subtitle && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {subtitle}
            </p>
          )}
          {trend && trendValue && (
            <p className={`text-sm mt-2 ${trendColors[trend]}`}>
              <span className="font-medium">{trendIcons[trend]} {trendValue}</span>
            </p>
          )}
        </div>
        {icon && (
          <div className="ml-4 text-3xl opacity-50">
            {icon}
          </div>
        )}
      </div>
    </div>
  );
};

interface AlertProps {
  type?: 'info' | 'success' | 'warning' | 'danger';
  children: React.ReactNode;
  className?: string;
}

export const Alert: React.FC<AlertProps> = ({ 
  type = 'info', 
  children, 
  className = '' 
}) => {
  return (
    <div className={`alert alert-${type} ${className}`}>
      {children}
    </div>
  );
};

interface BadgeProps {
  type?: 'primary' | 'success' | 'warning' | 'danger';
  children: React.ReactNode;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ 
  type = 'primary', 
  children, 
  className = '' 
}) => {
  return (
    <span className={`badge badge-${type} ${className}`}>
      {children}
    </span>
  );
};
