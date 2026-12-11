'use client';
import { useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';

export default function PrintClient({ product, qty }: { product: any; qty: number }) {
  useEffect(() => {
    // Slight delay to ensure everything mounts
    const t = setTimeout(() => {
      window.print();
    }, 500);
    return () => clearTimeout(t);
  }, []);

  const labels = Array.from({ length: qty }).map((_, i) => i);

  // Reusable component for one 15x15mm half
  const LabelHalf = () => (
    <div className="half">
      <div className="qr-container">
        <QRCodeSVG value={product.item_code || ''} size={28} level="M" />
      </div>
      <div className="product-code">{product.item_code}</div>
      <div className="product-price">LKR {Number(product.selling_price).toFixed(0)}</div>
    </div>
  );

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `
        :root {
          color-scheme: light;
        }
        @media print {
          @page {
            size: 1.2in 6in;
            margin: 0;
          }
          body {
            margin: 0 !important;
            padding: 0 !important;
            background: #fff !important;
            display: block !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .print-wrapper {
            display: block !important;
            padding: 0 !important;
            background: transparent !important;
            gap: 0 !important;
          }
          .label {
            margin: 0 !important;
            box-shadow: none !important;
            page-break-after: always !important;
            break-after: page !important;
          }
          .label:last-child {
            page-break-after: auto !important;
            break-after: auto !important;
          }
          .no-print { display: none !important; }
        }
        body {
          margin: 0;
          background: #f0f0f0;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .print-wrapper {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 10px;
          padding: 20px;
        }
        .label {
          width: 30mm;
          height: 15mm;
          background: #fff !important;
          display: flex;
          box-sizing: border-box;
          overflow: hidden;
          color: #000 !important;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        .half {
          width: 15mm;
          height: 15mm;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          box-sizing: border-box;
          padding: 0.5mm;
          border-right: 1px dashed #ccc;
        }
        .half:last-child {
          border-right: none;
        }
        .qr-container {
          margin-bottom: 2px;
        }
        .product-code {
          font-family: monospace;
          font-size: 5pt;
          font-weight: 600;
          text-align: center;
          margin-bottom: 1px;
          white-space: nowrap;
          overflow: hidden;
          max-width: 14mm;
        }
        .product-price {
          font-family: sans-serif;
          font-size: 5.5pt;
          font-weight: 900;
          text-align: center;
          white-space: nowrap;
        }
      `}} />

      <div className="print-wrapper">
        {labels.map(i => (
          <div key={i} className="label">
            <LabelHalf />
            <LabelHalf />
          </div>
        ))}
      </div>
    </>
  );
}
