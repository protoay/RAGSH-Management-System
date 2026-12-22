import React, { useMemo } from 'react';
import QRCode from 'qrcode';

interface VerificationQrSvgProps {
  value: string;
  size?: number;
  label?: string;
  className?: string;
}

/**
 * Real ISO-18004 scannable QR code rendered synchronously as crisp vector SVG.
 * Uses the `qrcode` library so any phone camera opens the encoded verification URL.
 */
export const VerificationQrSvg: React.FC<VerificationQrSvgProps> = ({
  value,
  size = 64,
  label,
  className = '',
}) => {
  const { pathData, totalSize } = useMemo(() => {
    const text = (value || 'VERIFY').trim();
    const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const margin = 2;
    let d = '';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.modules.get(r, c)) {
          d += `M${c + margin},${r + margin}h1v1h-1z`;
        }
      }
    }
    return { pathData: d, totalSize: count + margin * 2 };
  }, [value]);

  return (
    <div className={`inline-flex flex-col items-center ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${totalSize} ${totalSize}`}
        role="img"
        aria-label={label || 'Verification QR Code'}
        className="bg-white border border-slate-300 rounded-[2px] print:border-slate-500"
        shapeRendering="crispEdges"
      >
        <rect width={totalSize} height={totalSize} fill="#FFFFFF" />
        <path d={pathData} fill="#0F172A" />
      </svg>
      {label && (
        <span className="mt-0.5 text-[7px] font-semibold uppercase tracking-wide text-slate-600 print:text-black leading-none">
          {label}
        </span>
      )}
    </div>
  );
};

interface VerificationBarcodeSvgProps {
  value: string;
  height?: number;
  className?: string;
}

/**
 * Deterministic compact Code-style SVG barcode visual strictly for individual Report Cards.
 */
export const VerificationBarcodeSvg: React.FC<VerificationBarcodeSvgProps> = ({
  value,
  height = 22,
  className = '',
}) => {
  const bars = useMemo(() => {
    const clean = (value || 'VERIFIED').trim();
    const rects: Array<{ x: number; w: number }> = [];
    let x = 2;
    // Start guard
    rects.push({ x, w: 2 }); x += 3;
    rects.push({ x, w: 1 }); x += 2;
    for (let i = 0; i < clean.length; i++) {
      const code = clean.charCodeAt(i);
      for (let b = 0; b < 5; b++) {
        const w = ((code >> b) & 1) === 1 ? 2 : 1;
        rects.push({ x, w });
        x += w + 1;
      }
    }
    // End guard
    rects.push({ x, w: 1 }); x += 2;
    rects.push({ x, w: 2 }); x += 4;
    return { rects, totalWidth: x };
  }, [value]);

  return (
    <div className={`inline-flex flex-col items-center ${className}`}>
      <svg
        height={height}
        viewBox={`0 0 ${bars.totalWidth} ${height}`}
        className="max-w-[140px] w-full bg-white"
        shapeRendering="crispEdges"
        role="img"
        aria-label={`Barcode ${value}`}
      >
        <rect width={bars.totalWidth} height={height} fill="#FFFFFF" />
        {bars.rects.map((bar, i) => (
          <rect key={i} x={bar.x} y={0} width={bar.w} height={height} fill="#0F172A" />
        ))}
      </svg>
      <span className="text-[6.5px] font-mono tracking-wider text-slate-600 leading-tight mt-[1px]">
        {value}
      </span>
    </div>
  );
};
