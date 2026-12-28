import React from 'react';
import { humanizeLabel, statusBadgeClass } from '../../utils/formatters';

export default function StatusBadge({ status, label }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${statusBadgeClass(
        status
      )}`}
    >
      {label || humanizeLabel(status)}
    </span>
  );
}
