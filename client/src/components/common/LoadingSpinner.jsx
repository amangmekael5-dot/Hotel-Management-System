import React from 'react';
import { Loader2 } from 'lucide-react';

export default function LoadingSpinner({ text = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[240px] gap-3 text-neutral-500">
      <Loader2 className="w-8 h-8 animate-spin text-gold-500" />
      <p className="text-sm font-medium">{text}</p>
    </div>
  );
}
