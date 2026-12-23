import { useState } from 'react';
import { resolveStyleHex } from '../lib/houseModel';

/**
 * To-scale 2D SVG draft floor plan powered by houseModel.js.
 * Zero extra dependencies; uses native print-to-PDF with clear draft disclaimer.
 */
export function FloorPlan2D({ model }) {
  const [floorIdx, setFloorIdx] = useState(0);
  const floor = model.floors[floorIdx] || model.floors[0];
  const { widthFt, lengthFt, roadSide, northDeg } = model.plot;

  // Padding in feet around plot for dimension labels & road bar
  const pad = Math.max(6, Math.round(Math.max(widthFt, lengthFt) * 0.14));
  const vbW = widthFt + pad * 2;
  const vbH = lengthFt + pad * 2;
  const wallTint = resolveStyleHex('wallColor', model.style?.wallColor);

  const fontBase = Math.max(1.2, Math.min(2.1, Math.max(widthFt, lengthFt) * 0.036));

  function handlePrintPdf() {
    window.print();
  }

  return (
    <div className="floorplan-2d-root">
      <div className="floorplan-toolbar">
        <div className="floorplan-tabs" role="tablist" aria-label="Floor selector">
          {model.floors.map((f, idx) => (
            <button
              key={f.label}
              type="button"
              role="tab"
              aria-selected={floorIdx === idx}
              className={`fp-tab-btn ${floorIdx === idx ? 'is-active' : ''}`}
              onClick={() => setFloorIdx(idx)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-secondary fp-pdf-btn"
          onClick={handlePrintPdf}
        >
          Download PDF
        </button>
      </div>

      {model.unfitWarnings.length > 0 && (
        <div className="alert alert-error fp-warnings" role="alert">
          <strong>What does not fit comfortably:</strong>
          <ul>
            {model.unfitWarnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="floorplan-svg-wrap">
        <div className="fp-draft-banner">Draft for architect, not for construction</div>
        <svg
          className="floorplan-svg"
          viewBox={`0 0 ${vbW} ${vbH}`}
          role="img"
          aria-label={`Draft floor plan ${widthFt} by ${lengthFt} feet, ${floor.label}`}
        >
          {/* Plot background */}
          <rect
            x={pad}
            y={pad}
            width={widthFt}
            height={lengthFt}
            fill="#F8FAFC"
            stroke="#0F172A"
            strokeWidth={0.35}
            strokeDasharray="1.2 0.8"
          />

          {/* Road side indicator */}
          {roadSide === 'south' && (
            <g>
              <rect x={pad} y={pad + lengthFt + 1.2} width={widthFt} height={3.2} fill="#CBD5E1" rx={0.4} />
              <text
                x={pad + widthFt / 2}
                y={pad + lengthFt + 3.4}
                textAnchor="middle"
                fontSize={fontBase * 0.95}
                fontWeight="700"
                fill="#0F172A"
              >
                ROAD ({widthFt} ft)
              </text>
            </g>
          )}
          {roadSide === 'north' && (
            <g>
              <rect x={pad} y={pad - 4.4} width={widthFt} height={3.2} fill="#CBD5E1" rx={0.4} />
              <text
                x={pad + widthFt / 2}
                y={pad - 2.2}
                textAnchor="middle"
                fontSize={fontBase * 0.95}
                fontWeight="700"
                fill="#0F172A"
              >
                ROAD ({widthFt} ft)
              </text>
            </g>
          )}
          {roadSide === 'west' && (
            <g>
              <rect x={pad - 4.4} y={pad} width={3.2} height={lengthFt} fill="#CBD5E1" rx={0.4} />
              <text
                x={pad - 2.4}
                y={pad + lengthFt / 2}
                textAnchor="middle"
                fontSize={fontBase * 0.95}
                fontWeight="700"
                fill="#0F172A"
                transform={`rotate(-90 ${pad - 2.4} ${pad + lengthFt / 2})`}
              >
                ROAD ({lengthFt} ft)
              </text>
            </g>
          )}
          {roadSide === 'east' && (
            <g>
              <rect x={pad + widthFt + 1.2} y={pad} width={3.2} height={lengthFt} fill="#CBD5E1" rx={0.4} />
              <text
                x={pad + widthFt + 3.2}
                y={pad + lengthFt / 2}
                textAnchor="middle"
                fontSize={fontBase * 0.95}
                fontWeight="700"
                fill="#0F172A"
                transform={`rotate(90 ${pad + widthFt + 3.2} ${pad + lengthFt / 2})`}
              >
                ROAD ({lengthFt} ft)
              </text>
            </g>
          )}

          {/* Plot outer dimension labels */}
          {roadSide !== 'north' && (
            <text
              x={pad + widthFt / 2}
              y={pad - 1.2}
              textAnchor="middle"
              fontSize={fontBase * 0.9}
              fill="#475569"
            >
              {widthFt} ft
            </text>
          )}
          {roadSide !== 'west' && (
            <text
              x={pad - 1.4}
              y={pad + lengthFt / 2}
              textAnchor="middle"
              fontSize={fontBase * 0.9}
              fill="#475569"
              transform={`rotate(-90 ${pad - 1.4} ${pad + lengthFt / 2})`}
            >
              {lengthFt} ft
            </text>
          )}

          {/* North arrow */}
          <g transform={`translate(${vbW - pad * 0.55}, ${pad * 0.55}) rotate(${northDeg})`}>
            <circle cx="0" cy="0" r={pad * 0.36} fill="#FFFFFF" stroke="#1B4B8F" strokeWidth={0.28} />
            <polygon points={`0,${-pad * 0.28} ${-pad * 0.12},${pad * 0.14} 0,${pad * 0.06} ${pad * 0.12},${pad * 0.14}`} fill="#1B4B8F" />
            <text y={-pad * 0.42} textAnchor="middle" fontSize={fontBase * 0.85} fontWeight="700" fill="#1B4B8F">
              N
            </text>
          </g>

          {/* Parking bay (Ground floor only) */}
          {floorIdx === 0 && model.parking && (
            <g>
              <rect
                x={pad + model.parking.x}
                y={pad + model.parking.y}
                width={model.parking.w}
                height={model.parking.h}
                fill="#E2E8F0"
                stroke="#64748B"
                strokeWidth={0.22}
                strokeDasharray="0.8 0.5"
              />
              <text
                x={pad + model.parking.x + model.parking.w / 2}
                y={pad + model.parking.y + model.parking.h / 2 + fontBase * 0.28}
                textAnchor="middle"
                fontSize={fontBase * 0.65}
                fill="#334155"
              >
                {model.parking.label}
              </text>
            </g>
          )}

          {/* Building footprint shell tinted with current style wall color */}
          <rect
            x={pad + model.footprint.x}
            y={pad + model.footprint.y}
            width={model.footprint.widthFt}
            height={model.footprint.lengthFt}
            fill={wallTint}
            stroke="#0F172A"
            strokeWidth={0.5}
          />

          {/* Rooms */}
          {floor.rooms.map((room) => (
            <g key={room.id}>
              <rect
                x={pad + room.x}
                y={pad + room.y}
                width={room.w}
                height={room.h}
                fill={room.fill}
                stroke="#334155"
                strokeWidth={0.18}
              />
              {room.type === 'stairs' &&
                Array.from({ length: 6 }).map((_, i) => {
                  const sy = pad + room.y + ((i + 1) * room.h) / 7;
                  return (
                    <line
                      key={`${room.id}-step-${i}`}
                      x1={pad + room.x + 0.3}
                      y1={sy}
                      x2={pad + room.x + room.w - 0.3}
                      y2={sy}
                      stroke="#7E22CE"
                      strokeWidth={0.15}
                    />
                  );
                })}
              <text
                x={pad + room.x + room.w / 2}
                y={pad + room.y + room.h / 2 - fontBase * 0.15}
                textAnchor="middle"
                fontSize={Math.max(0.85, Math.min(fontBase * 0.85, room.w * 0.14))}
                fontWeight="700"
                fill="#0F172A"
              >
                {room.name}
              </text>
              <text
                x={pad + room.x + room.w / 2}
                y={pad + room.y + room.h / 2 + fontBase * 0.85}
                textAnchor="middle"
                fontSize={Math.max(0.75, Math.min(fontBase * 0.72, room.w * 0.13))}
                fill="#475569"
              >
                {room.w}×{room.h} ft
              </text>
            </g>
          ))}

          {/* Walls */}
          {floor.walls.map((w) => (
            <line
              key={w.id}
              x1={pad + w.x1}
              y1={pad + w.y1}
              x2={pad + w.x2}
              y2={pad + w.y2}
              stroke="#0F172A"
              strokeWidth={w.thickness}
              strokeLinecap="square"
            />
          ))}

          {/* Doors */}
          {floor.doors.map((d) =>
            d.orientation === 'h' ? (
              <line
                key={d.id}
                x1={pad + d.x - d.w / 2}
                y1={pad + d.y}
                x2={pad + d.x + d.w / 2}
                y2={pad + d.y}
                stroke="#1B4B8F"
                strokeWidth={0.95}
              />
            ) : (
              <line
                key={d.id}
                x1={pad + d.x}
                y1={pad + d.y - d.w / 2}
                x2={pad + d.x}
                y2={pad + d.y + d.w / 2}
                stroke="#1B4B8F"
                strokeWidth={0.95}
              />
            )
          )}

          {/* Windows */}
          {floor.windows.map((win) =>
            win.orientation === 'h' ? (
              <line
                key={win.id}
                x1={pad + win.x - win.w / 2}
                y1={pad + win.y}
                x2={pad + win.x + win.w / 2}
                y2={pad + win.y}
                stroke="#0EA5E9"
                strokeWidth={0.9}
              />
            ) : (
              <line
                key={win.id}
                x1={pad + win.x}
                y1={pad + win.y - win.w / 2}
                x2={pad + win.x}
                y2={pad + win.y + win.w / 2}
                stroke="#0EA5E9"
                strokeWidth={0.9}
              />
            )
          )}
        </svg>
        <div className="fp-legend">
          <span><i className="fp-swatch fp-swatch-wall" /> Wall</span>
          <span><i className="fp-swatch fp-swatch-door" /> Door</span>
          <span><i className="fp-swatch fp-swatch-win" /> Window</span>
          <span><i className="fp-swatch fp-swatch-sb" /> Setback</span>
        </div>
        <p className="field-hint fp-meta-note">
          Footprint: {model.footprint.widthFt}×{model.footprint.lengthFt} ft ({model.footprint.areaSqFt} sq ft) ·
          Setbacks N/S/E/W: {model.setbacks.north}/{model.setbacks.south}/{model.setbacks.east}/{model.setbacks.west} ft ·
          Total built-up: {model.totalBuiltUpSqFt} sq ft
        </p>
      </div>
    </div>
  );
}
