import React, { useEffect, useState } from 'react';

export const AnimatedCounter = ({ value, duration = 800, prefix = '', suffix = '', decimals = 1 }) => {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const numericTarget = typeof value === 'number' 
      ? value 
      : parseFloat(String(value).replace(/[^0-9.-]/g, '')) || 0;

    const startVal = displayValue;
    const startTime = performance.now();

    const updateCounter = (currentTime) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // Smooth cubic ease out
      const easeOut = 1 - Math.pow(1 - progress, 3);
      const current = startVal + (numericTarget - startVal) * easeOut;

      setDisplayValue(current);

      if (progress < 1) {
        requestAnimationFrame(updateCounter);
      }
    };

    requestAnimationFrame(updateCounter);
  }, [value, duration]);

  const formatted = decimals > 0 
    ? displayValue.toFixed(decimals) 
    : Math.round(displayValue);

  return (
    <span>
      {prefix}{formatted}{suffix}
    </span>
  );
};
