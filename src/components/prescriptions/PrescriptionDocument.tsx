'use client'

import React from 'react'
import { DigitalPrescription } from '@/types/digitalPrescription'
import { HospitalProfile, DoctorProfile } from '@/types/hospitalProfile'

export interface VitalsPoint {
  date: string
  temp?: number
  systolic?: number
  diastolic?: number
}

interface PrescriptionDocumentProps {
  prescription: Partial<DigitalPrescription>
  hospitalProfile?: Partial<HospitalProfile> | null
  doctorProfile?: Partial<DoctorProfile> | null
  doctorName?: string
  vitalsHistory?: VitalsPoint[]
}

function MiniTrendChart({
  title,
  points,
  unit,
}: {
  title: string
  points: Array<{ label: string; value: number }>
  unit: string
}) {
  if (points.length < 2) return null
  const width = 240
  const height = 64
  const pad = 10
  const vals = points.map((p) => p.value)
  const min = Math.min(...vals)
  const max = Math.max(...vals)
  const range = max - min || 1

  const coords = points.map((p, i) => {
    const x = pad + (i / (points.length - 1)) * (width - pad * 2)
    const y = height - pad - ((p.value - min) / range) * (height - pad * 2)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })

  return (
    <div className="border border-slate-200 p-2 bg-white">
      <div className="flex justify-between text-[10px] text-slate-600 mb-1">
        <span className="font-semibold">{title}</span>
        <span>
          {min}–{max} {unit}
        </span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-14">
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="text-primary"
          points={coords.join(' ')}
        />
      </svg>
    </div>
  )
}

export function PrescriptionDocument({
  prescription,
  hospitalProfile,
  doctorProfile,
  doctorName,
  vitalsHistory = [],
}: PrescriptionDocumentProps) {
  const meds = prescription.medicines || []
  const hasAnyPrice = meds.some((m) => typeof m.price === 'number' && !Number.isNaN(m.price))
  const totalAmount = hasAnyPrice
    ? meds.reduce((sum, m) => sum + (typeof m.price === 'number' ? m.price * (m.totalQty || 1) : 0), 0)
    : 0

  const tempPoints = vitalsHistory
    .filter((v) => typeof v.temp === 'number')
    .map((v) => ({ label: v.date, value: v.temp! }))
  const bpPoints = vitalsHistory
    .filter((v) => typeof v.systolic === 'number')
    .map((v) => ({ label: v.date, value: v.systolic! }))

  const showCharts =
    Boolean(prescription.chartsEnabled) && (tempPoints.length >= 2 || bpPoints.length >= 2)

  const signatureUrl = doctorProfile?.signatureUrl || hospitalProfile?.signatureImageUrl

  return (
    <div className="prescription-paper bg-white text-slate-900 border border-slate-200 p-6 text-[11pt] leading-snug font-sans">
      <style jsx global>{`
        @media print {
          @page {
            size: A4;
            margin: 12mm;
          }
          body * {
            visibility: hidden;
          }
          .prescription-print-area,
          .prescription-print-area * {
            visibility: visible;
          }
          .prescription-print-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
          .prescription-paper {
            border: none !important;
            padding: 0 !important;
          }
          .rx-table thead {
            display: table-header-group;
          }
          .rx-footer {
            break-inside: avoid;
          }
        }
      `}</style>

      {/* Header */}
      <div className="flex justify-between items-start gap-4 pb-3 border-b border-slate-300">
        <div className="flex items-start gap-3">
          {hospitalProfile?.showLogo !== false && hospitalProfile?.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={hospitalProfile.logoUrl}
              alt="Hospital Logo"
              className="h-12 w-12 object-contain"
            />
          )}
          <div className="space-y-0.5">
            <h2 className="text-base font-bold text-primary tracking-tight">
              {hospitalProfile?.hospitalName || 'Hospital Name'}
            </h2>
            {hospitalProfile?.tagline && (
              <p className="text-[10px] text-slate-600">{hospitalProfile.tagline}</p>
            )}
            {(hospitalProfile?.address || hospitalProfile?.city) && (
              <p className="text-[10px] text-slate-600">
                {[
                  hospitalProfile.address,
                  hospitalProfile.city,
                  hospitalProfile.state,
                  hospitalProfile.pincode,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            )}
            {(hospitalProfile?.phone || hospitalProfile?.email) && (
              <p className="text-[10px] text-slate-600">
                {[
                  hospitalProfile.phone ? `Ph: ${hospitalProfile.phone}` : null,
                  hospitalProfile.email,
                ]
                  .filter(Boolean)
                  .join(' | ')}
              </p>
            )}
            {hospitalProfile?.showTimings !== false &&
              (hospitalProfile?.timings || hospitalProfile?.closedDays) && (
                <p className="text-[10px] text-slate-600">
                  {[
                    hospitalProfile.timings ? `Timings: ${hospitalProfile.timings}` : null,
                    hospitalProfile.closedDays ? `Closed: ${hospitalProfile.closedDays}` : null,
                  ]
                    .filter(Boolean)
                    .join(' | ')}
                </p>
              )}
            {hospitalProfile?.showRegistrationNumber !== false &&
              hospitalProfile?.registrationNumber && (
                <p className="text-[10px] text-slate-600">
                  Reg. No: {hospitalProfile.registrationNumber}
                </p>
              )}
          </div>
        </div>

        <div className="text-right space-y-0.5 shrink-0">
          <p className="text-sm font-bold text-slate-900">{doctorName || 'Doctor'}</p>
          {doctorProfile?.qualifications && (
            <p className="text-[10px] text-slate-700">{doctorProfile.qualifications}</p>
          )}
          {doctorProfile?.speciality && (
            <p className="text-[10px] text-slate-600">{doctorProfile.speciality}</p>
          )}
          {doctorProfile?.registrationNumber && (
            <p className="text-[10px] text-slate-600">
              Reg. No: {doctorProfile.registrationNumber}
            </p>
          )}
          {doctorProfile?.mobile && (
            <p className="text-[10px] text-slate-600">Mob: {doctorProfile.mobile}</p>
          )}
        </div>
      </div>

      {/* Patient Strip */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-1 py-3 border-b border-slate-200 text-xs">
        <div>
          <span className="text-slate-500">Patient:</span>{' '}
          <span className="font-semibold">
            {prescription.patientSnapshot?.name || '—'}
          </span>
          {prescription.patientSnapshot?.patientId && (
            <span className="text-slate-500 ml-1">
              ({prescription.patientSnapshot.patientId})
            </span>
          )}
        </div>
        <div className="text-right">
          <span className="text-slate-500">Date:</span>{' '}
          <span>
            {prescription.dateTime
              ? prescription.dateTime.replace('T', ' ')
              : new Date().toISOString().slice(0, 10)}
          </span>
        </div>
        {(prescription.patientSnapshot?.age || prescription.patientSnapshot?.gender) && (
          <div>
            <span className="text-slate-500">Age / Gender:</span>{' '}
            {[prescription.patientSnapshot?.age, prescription.patientSnapshot?.gender]
              .filter(Boolean)
              .join(' / ')}
          </div>
        )}
        {(prescription.vitals?.temp ||
          prescription.vitals?.bp ||
          prescription.vitals?.pulse ||
          prescription.vitals?.weight) && (
          <div className="text-right">
            <span className="text-slate-500">Vitals:</span>{' '}
            {[
              prescription.vitals?.temp ? `Temp ${prescription.vitals.temp}°F` : null,
              prescription.vitals?.bp ? `BP ${prescription.vitals.bp}` : null,
              prescription.vitals?.pulse ? `Pulse ${prescription.vitals.pulse}` : null,
              prescription.vitals?.weight ? `Wt ${prescription.vitals.weight}kg` : null,
            ]
              .filter(Boolean)
              .join(', ')}
          </div>
        )}
        {prescription.patientSnapshot?.address && (
          <div className="col-span-2">
            <span className="text-slate-500">Address:</span>{' '}
            {prescription.patientSnapshot.address}
          </div>
        )}
        {prescription.diagnosis && (
          <div className="col-span-2 pt-1">
            <span className="text-slate-500">Diagnosis:</span>{' '}
            <span className="font-medium">{prescription.diagnosis}</span>
          </div>
        )}
      </div>

      {/* Rx Block */}
      <div className="py-4">
        <p className="text-sm font-bold text-primary mb-2">Rx</p>
        <table className="rx-table w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-300 text-left text-slate-600">
              <th className="py-1.5 pr-2 font-semibold">Medicine</th>
              <th className="py-1.5 pr-2 font-semibold">Dosage</th>
              <th className="py-1.5 pr-2 font-semibold">Duration</th>
              {hasAnyPrice && <th className="py-1.5 text-right font-semibold">Price</th>}
            </tr>
          </thead>
          <tbody>
            {meds.length === 0 ? (
              <tr>
                <td
                  colSpan={hasAnyPrice ? 4 : 3}
                  className="py-4 text-center text-slate-400"
                >
                  No medicines added
                </td>
              </tr>
            ) : (
              meds.map((m, idx) => (
                <tr key={m.id || idx} className="border-b border-slate-100 align-top">
                  <td className="py-2 pr-2">
                    <div className="font-medium text-slate-900">
                      {idx + 1}. {m.medicineName || '—'}
                    </div>
                    {m.notes && (
                      <div className="text-[10px] text-slate-500 mt-0.5">{m.notes}</div>
                    )}
                  </td>
                  <td className="py-2 pr-2">
                    <div>{m.dosagePattern || '—'}</div>
                    <div className="text-[10px] text-slate-500">{m.timing}</div>
                  </td>
                  <td className="py-2 pr-2">
                    <div>{m.durationDays ? `${m.durationDays} day(s)` : '—'}</div>
                    <div className="text-[10px] text-slate-500">
                      Qty: {m.totalQty} {m.unit}
                    </div>
                  </td>
                  {hasAnyPrice && (
                    <td className="py-2 text-right">
                      {typeof m.price === 'number'
                        ? (m.price * (m.totalQty || 1)).toFixed(2)
                        : '—'}
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
          {hasAnyPrice && meds.length > 0 && (
            <tfoot>
              <tr className="border-t border-slate-300 font-semibold">
                <td colSpan={3} className="py-2 text-right pr-2">
                  Total
                </td>
                <td className="py-2 text-right">{totalAmount.toFixed(2)}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Advice & Follow-up */}
      {(prescription.advice || prescription.followUpDate) && (
        <div className="py-3 border-t border-slate-200 space-y-1 text-xs">
          {prescription.advice && (
            <div>
              <span className="font-semibold text-slate-700">Advice:</span>{' '}
              <span className="text-slate-800 whitespace-pre-line">{prescription.advice}</span>
            </div>
          )}
          {prescription.followUpDate && (
            <div>
              <span className="font-semibold text-slate-700">Follow-up Date:</span>{' '}
              <span>{prescription.followUpDate}</span>
            </div>
          )}
        </div>
      )}

      {/* Optional Vitals Trend Charts */}
      {showCharts && (
        <div className="py-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <MiniTrendChart title="Temperature Trend" points={tempPoints} unit="°F" />
          <MiniTrendChart title="Systolic BP Trend" points={bpPoints} unit="mmHg" />
        </div>
      )}

      {/* Footer */}
      <div className="rx-footer pt-6 mt-4 border-t border-slate-300 flex justify-between items-end gap-4 text-xs">
        <div className="space-y-1 text-[10px] text-slate-500 max-w-sm">
          {hospitalProfile?.defaultAdviceFooter && <p>{hospitalProfile.defaultAdviceFooter}</p>}
          {hospitalProfile?.footerNote && <p>{hospitalProfile.footerNote}</p>}
          <p className="italic">Digitally generated prescription</p>
        </div>
        <div className="text-right space-y-1">
          {signatureUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={signatureUrl}
              alt="Signature"
              className="h-10 ml-auto object-contain"
            />
          )}
          <p className="font-semibold text-slate-900">{doctorName || 'Doctor'}</p>
          {doctorProfile?.qualifications && (
            <p className="text-[10px] text-slate-600">{doctorProfile.qualifications}</p>
          )}
        </div>
      </div>
    </div>
  )
}
