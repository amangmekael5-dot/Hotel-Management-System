import React from 'react';
import { Loader2, Inbox } from 'lucide-react';

export default function Table({ columns, data = [], loading = false, emptyText = 'No records found.', keyField = 'id' }) {
  const statusCol = columns.find((c) => c.key === 'status');
  const actionsCol = columns.find((c) => c.key === 'actions');
  const primaryCol = columns[0];
  const detailCols = columns.filter(
    (c) => c !== primaryCol && c !== statusCol && c !== actionsCol
  );

  return (
    <div className="w-full">
      {/* Mobile Card View (< md) */}
      <div className="md:hidden divide-y divide-neutral-100">
        {loading ? (
          <div className="px-4 py-12 text-center text-neutral-500 flex flex-col items-center gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-gold-500" />
            <span className="text-sm">Loading records...</span>
          </div>
        ) : data.length === 0 ? (
          <div className="px-4 py-12 text-center text-neutral-400 flex flex-col items-center gap-2">
            <Inbox className="w-8 h-8 text-neutral-300" />
            <span className="text-sm">{emptyText}</span>
          </div>
        ) : (
          data.map((row, rowIdx) => (
            <div
              key={row[keyField] ?? rowIdx}
              className="p-4 space-y-3 hover:bg-gold-50/40 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  {primaryCol?.render ? primaryCol.render(row, rowIdx) : row[primaryCol?.key] ?? '—'}
                </div>
                {statusCol && (
                  <div className="shrink-0">
                    {statusCol.render ? statusCol.render(row, rowIdx) : row[statusCol.key]}
                  </div>
                )}
              </div>

              {detailCols.length > 0 && (
                <div className="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-neutral-100">
                  {detailCols.map((col, idx) => (
                    <div key={col.key || idx} className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 mb-0.5">
                        {col.label}
                      </p>
                      <div className="text-xs text-neutral-800 break-words">
                        {col.render ? col.render(row, rowIdx) : row[col.key] ?? '—'}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {actionsCol && (
                <div className="flex items-center justify-end gap-1 pt-2 border-t border-neutral-100">
                  {actionsCol.render ? actionsCol.render(row, rowIdx) : null}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Tablet & Desktop Table View (>= md) */}
      <div className="hidden md:block w-full overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-neutral-200 bg-neutral-50/80">
              {columns.map((col, idx) => (
                <th
                  key={col.key || idx}
                  className={`px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500 whitespace-nowrap ${col.className || ''}`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {loading ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center text-neutral-500">
                  <div className="flex flex-col items-center gap-2">
                    <Loader2 className="w-6 h-6 animate-spin text-gold-500" />
                    <span className="text-sm">Loading records...</span>
                  </div>
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center text-neutral-400">
                  <div className="flex flex-col items-center gap-2">
                    <Inbox className="w-8 h-8 text-neutral-300" />
                    <span className="text-sm">{emptyText}</span>
                  </div>
                </td>
              </tr>
            ) : (
              data.map((row, rowIdx) => (
                <tr
                  key={row[keyField] ?? rowIdx}
                  className="hover:bg-gold-50/40 transition-colors"
                >
                  {columns.map((col, colIdx) => (
                    <td
                      key={col.key || colIdx}
                      className={`px-4 py-3.5 text-sm text-neutral-700 align-middle ${col.tdClassName || ''}`}
                    >
                      {col.render ? col.render(row, rowIdx) : row[col.key] ?? '—'}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
