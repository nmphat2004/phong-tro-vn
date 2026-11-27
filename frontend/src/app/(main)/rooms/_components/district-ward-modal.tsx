'use client';

import { hcmDistricts } from '@/lib/catalog';
import { ArrowLeft, ChevronRight, X } from 'lucide-react';

interface DistrictWardModalProps {
  open: boolean;
  view: 'districts' | 'wards';
  browsingDistrict: string;
  selectedDistrict: string;
  selectedWard: string;
  onClose: () => void;
  onBackToDistricts: () => void;
  onSelectAllDistricts: () => void;
  onPickDistrict: (districtName: string) => void;
  onClearWard: () => void;
  onSelectWard: (wardName: string) => void;
}

export function DistrictWardModal({
  open,
  view,
  browsingDistrict,
  selectedDistrict,
  selectedWard,
  onClose,
  onBackToDistricts,
  onSelectAllDistricts,
  onPickDistrict,
  onClearWard,
  onSelectWard,
}: DistrictWardModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="flex max-h-[80vh] w-full max-w-md flex-col rounded-2xl bg-card shadow-2xl">
        <div className="flex items-center gap-3 border-b border-border px-5 py-4">
          {view === 'wards' ? (
            <button
              onClick={onBackToDistricts}
              className="cursor-pointer rounded-lg p-1 transition-colors hover:bg-secondary"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          ) : null}
          <h3 className="flex-1 text-lg font-semibold">
            {view === 'districts' ? 'Hồ Chí Minh' : browsingDistrict}
          </h3>
          <button
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1 transition-colors hover:bg-secondary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {view === 'districts' ? (
            <>
              <button
                onClick={onSelectAllDistricts}
                className="flex w-full cursor-pointer items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-secondary"
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded border-2 ${selectedDistrict === 'all' ? 'border-primary bg-primary' : 'border-border'}`}
                >
                  {selectedDistrict === 'all' && (
                    <span className="text-xs text-white">✓</span>
                  )}
                </span>
                <span className="flex-1 font-medium">Tất cả</span>
              </button>

              {hcmDistricts.map((d) => (
                <button
                  key={d.name}
                  onClick={() => onPickDistrict(d.name)}
                  className="flex w-full cursor-pointer items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-secondary"
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded border-2 ${selectedDistrict === d.name ? 'border-primary bg-primary' : 'border-border'}`}
                  >
                    {selectedDistrict === d.name && (
                      <span className="text-xs text-white">✓</span>
                    )}
                  </span>
                  <span className="flex-1">{d.name}</span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </button>
              ))}
            </>
          ) : (
            <>
              <button
                onClick={onClearWard}
                className="flex w-full cursor-pointer items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-secondary"
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded border-2 ${!selectedWard ? 'border-primary bg-primary' : 'border-border'}`}
                >
                  {!selectedWard && (
                    <span className="text-xs text-white">✓</span>
                  )}
                </span>
                <span className="flex-1 font-medium">Tất cả</span>
              </button>

              {hcmDistricts
                .find((d) => d.name === browsingDistrict)
                ?.wards.map((w) => (
                  <button
                    key={w.name}
                    onClick={() => onSelectWard(w.name)}
                    className="flex w-full cursor-pointer items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-secondary"
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded border-2 ${selectedWard === w.name ? 'border-primary bg-primary' : 'border-border'}`}
                    >
                      {selectedWard === w.name && (
                        <span className="text-xs text-white">✓</span>
                      )}
                    </span>
                    <div className="flex-1">
                      <span className="block font-medium">{w.name}</span>
                      {w.streets && (
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {w.streets[0]}
                        </span>
                      )}
                    </div>
                  </button>
                ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
