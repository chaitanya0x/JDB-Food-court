import React, { useEffect, useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  Layers,
  Palette,
  Sparkles,
  Type,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';

interface SvgLayerItem {
  id: string;
  label: string;
  visible: boolean;
  fill: string;
}

interface SvgTextItem {
  index: number;
  text: string;
}

const CAKE_TEMPLATE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" width="600" height="400">
  <g id="layer-backdrop" data-layer-name="Cream Backdrop">
    <rect width="600" height="400" rx="24" fill="#FFF8EC"/>
    <rect x="16" y="16" width="568" height="368" rx="18" fill="none" stroke="#F5B82E" stroke-width="4" stroke-dasharray="10 6"/>
  </g>
  <g id="layer-tier-illustration" data-layer-name="Celebration Cake Art">
    <rect x="200" y="210" width="200" height="82" rx="12" fill="#4B1F0F"/>
    <rect x="230" y="150" width="140" height="60" rx="10" fill="#F5B82E"/>
    <path d="M230 165 Q250 180 270 165 T310 165 T350 165 T370 165" fill="none" stroke="#FFF8EC" stroke-width="5" stroke-linecap="round"/>
    <rect x="295" y="114" width="10" height="36" rx="3" fill="#4B1F0F"/>
    <ellipse cx="300" cy="106" rx="7" ry="11" fill="#F5B82E"/>
  </g>
  <g id="layer-accents" data-layer-name="Golden Confetti Stars">
    <circle cx="115" cy="110" r="8" fill="#F5B82E"/>
    <circle cx="485" cy="105" r="10" fill="#4B1F0F"/>
    <circle cx="135" cy="285" r="6" fill="#4B1F0F"/>
    <circle cx="465" cy="275" r="8" fill="#F5B82E"/>
  </g>
  <g id="layer-headline" data-layer-name="Celebration Headline">
    <text x="300" y="68" text-anchor="middle" font-family="Georgia, serif" font-size="30" font-weight="bold" fill="#4B1F0F">Happy Birthday!</text>
  </g>
  <g id="layer-brand-footer" data-layer-name="Bakery Signature">
    <text x="300" y="344" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="600" fill="#4B1F0F">JDB Bakery &amp; Food Stall · Eluru</text>
  </g>
</svg>`;

const PROMO_TEMPLATE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 420" width="800" height="420">
  <g id="layer-bg" data-layer-name="Chocolate Banner Background">
    <rect width="800" height="420" rx="24" fill="#4B1F0F"/>
    <circle cx="690" cy="95" r="130" fill="#F5B82E" opacity="0.16"/>
  </g>
  <g id="layer-border" data-layer-name="Golden Frame">
    <rect x="20" y="20" width="760" height="380" rx="18" fill="none" stroke="#F5B82E" stroke-width="3"/>
  </g>
  <g id="layer-badge" data-layer-name="Offer Highlight Badge">
    <rect x="52" y="54" width="220" height="38" rx="8" fill="#F5B82E"/>
    <text x="162" y="79" text-anchor="middle" font-family="sans-serif" font-size="15" font-weight="700" fill="#4B1F0F">ELURU FESTIVAL SPECIAL</text>
  </g>
  <g id="layer-copy" data-layer-name="Headline &amp; Offer Copy">
    <text x="52" y="160" font-family="Georgia, serif" font-size="44" font-weight="bold" fill="#FFF8EC">Cool Cakes From ₹300</text>
    <text x="52" y="218" font-family="sans-serif" font-size="22" fill="#F3E6D2">Freshly Baked Every Morning · Free 3 km Cash on Delivery</text>
  </g>
  <g id="layer-cta" data-layer-name="Store Contact Strip">
    <rect x="52" y="292" width="440" height="58" rx="12" fill="#FFF8EC"/>
    <text x="272" y="328" text-anchor="middle" font-family="sans-serif" font-size="19" font-weight="700" fill="#4B1F0F">JDB Bakery · WhatsApp +91 90008 12617</text>
  </g>
</svg>`;

function sanitizeSvg(raw: string): string {
  return DOMPurify.sanitize(raw, { USE_PROFILES: { svg: true } });
}

function parseSvgStructure(svgMarkup: string): {
  sanitized: string;
  layers: SvgLayerItem[];
  texts: SvgTextItem[];
} {
  const sanitized = sanitizeSvg(svgMarkup);
  const parser = new DOMParser();
  const doc = parser.parseFromString(sanitized, 'image/svg+xml');
  const svgEl = doc.querySelector('svg');
  if (!svgEl) return { sanitized, layers: [], texts: [] };

  const groupNodes = Array.from(svgEl.children).filter(
    (el) => el.tagName.toLowerCase() === 'g',
  );

  const layers: SvgLayerItem[] = groupNodes.map((g, idx) => {
    const id = g.getAttribute('id') || `layer-${idx + 1}`;
    if (!g.getAttribute('id')) g.setAttribute('id', id);
    const label = g.getAttribute('data-layer-name') || id.replace(/[-_]/g, ' ');
    const styleDisplay = (g as HTMLElement).style?.display || g.getAttribute('display') || '';
    const visible = styleDisplay !== 'none';
    const firstShape = g.querySelector('rect, circle, ellipse, path, polygon, text');
    const fill = firstShape?.getAttribute('fill') || '#4B1F0F';
    return { id, label, visible, fill };
  });

  const textNodes = Array.from(svgEl.querySelectorAll('text'));
  const texts: SvgTextItem[] = textNodes.map((t, index) => ({
    index,
    text: t.textContent || '',
  }));

  return {
    sanitized: new XMLSerializer().serializeToString(svgEl),
    layers,
    texts,
  };
}

export const LayeredSvgStudio: React.FC<{
  mode: 'cake' | 'promo';
  value: string;
  onChange: (svg: string) => void;
  title?: string;
}> = ({ mode, value, onChange, title }) => {
  const defaultTemplate = mode === 'promo' ? PROMO_TEMPLATE_SVG : CAKE_TEMPLATE_SVG;
  const [svgMarkup, setSvgMarkup] = useState<string>(() =>
    sanitizeSvg(value || defaultTemplate),
  );
  const [prompt, setPrompt] = useState(
    mode === 'promo'
      ? 'Diwali celebration cool cake and sweets combo banner with warm gold borders'
      : 'Floral golden birthday cake topper card for Ananya turning 5',
  );
  const [generating, setGenerating] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  useEffect(() => {
    if (value) {
      setSvgMarkup(sanitizeSvg(value));
    }
  }, [value]);

  const parsed = useMemo(() => parseSvgStructure(svgMarkup), [svgMarkup]);

  const commitSvg = (nextDocSvg: string) => {
    const clean = sanitizeSvg(nextDocSvg);
    setSvgMarkup(clean);
    onChange(clean);
  };

  const mutateSvg = (mutator: (svgEl: SVGSVGElement) => void) => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(parsed.sanitized, 'image/svg+xml');
    const svgEl = doc.querySelector('svg');
    if (!svgEl) return;
    mutator(svgEl);
    commitSvg(new XMLSerializer().serializeToString(svgEl));
  };

  const handleToggleLayer = (layerId: string) => {
    mutateSvg((svgEl) => {
      const g = svgEl.querySelector(`g[id="${CSS.escape(layerId)}"]`);
      if (!g) return;
      const isHidden = g.getAttribute('display') === 'none';
      if (isHidden) {
        g.removeAttribute('display');
      } else {
        g.setAttribute('display', 'none');
      }
    });
  };

  const handleMoveLayer = (idx: number, direction: -1 | 1) => {
    mutateSvg((svgEl) => {
      const groups = Array.from(svgEl.children).filter(
        (el) => el.tagName.toLowerCase() === 'g',
      );
      const targetIdx = idx + direction;
      if (targetIdx < 0 || targetIdx >= groups.length) return;
      const current = groups[idx];
      const neighbor = groups[targetIdx];
      if (direction === -1) {
        svgEl.insertBefore(current, neighbor);
      } else {
        svgEl.insertBefore(neighbor, current);
      }
    });
  };

  const handleRecolorLayer = (layerId: string, color: string) => {
    mutateSvg((svgEl) => {
      const g = svgEl.querySelector(`g[id="${CSS.escape(layerId)}"]`);
      if (!g) return;
      const shapes = g.querySelectorAll('rect, circle, ellipse, path, polygon, text');
      shapes.forEach((shape) => {
        const currFill = shape.getAttribute('fill');
        if (currFill && currFill !== 'none') {
          shape.setAttribute('fill', color);
        }
        const currStroke = shape.getAttribute('stroke');
        if (currStroke && currStroke !== 'none') {
          shape.setAttribute('stroke', color);
        }
      });
    });
  };

  const handleTextEdit = (index: number, nextText: string) => {
    mutateSvg((svgEl) => {
      const textNodes = svgEl.querySelectorAll('text');
      const node = textNodes[index];
      if (node) node.textContent = nextText;
    });
  };

  const handleGenerateAiSvg = async () => {
    if (!prompt.trim()) return;
    setGenerating(true);
    setAiNotice(null);
    try {
      const resp = await apiFetch('/api/ai/svg-layers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, mode }),
      });
      const data = (await resp.json()) as { svg?: string; error?: string };
      if (!resp.ok || !data.svg) {
        setAiNotice(
          data.error ||
            'Could not generate AI layered SVG right now. You can continue customizing the editable layers below.',
        );
        return;
      }
      commitSvg(data.svg);
    } catch {
      setAiNotice('Network error while generating layered SVG.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadSvg = () => {
    const blob = new Blob([parsed.sanitized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `jdb-${mode}-layered-design.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-2xl border border-[#4B1F0F]/15 bg-white p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-[#4B1F0F]" />
          <h3 className="text-lg font-semibold text-[#4B1F0F]">
            {title ||
              (mode === 'promo'
                ? 'Editable-Layer Promo Banner Studio'
                : 'Editable-Layer Cake Topper & Card Studio')}
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => commitSvg(defaultTemplate)}
            className="px-3 py-1.5 rounded-lg border border-[#4B1F0F]/20 text-xs font-medium text-[#4B1F0F] hover:bg-[#FFF8EC] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Reset Template
          </button>
          <button
            type="button"
            onClick={handleDownloadSvg}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4B1F0F] text-[#FFF8EC] text-xs font-medium hover:bg-[#3A170B] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export .svg</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe your layered vector graphic..."
          className="flex-1 px-3.5 py-2 text-sm rounded-xl border border-[#4B1F0F]/20 bg-[#FFF8EC]/50 focus:outline-none focus:border-[#4B1F0F]"
        />
        <button
          type="button"
          onClick={() => void handleGenerateAiSvg()}
          disabled={generating}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#F5B82E] text-[#4B1F0F] text-sm font-semibold hover:bg-[#e5a81f] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>{generating ? 'Generating Layers...' : 'Generate AI Layers'}</span>
        </button>
      </div>

      {aiNotice && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          {aiNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 rounded-xl border border-[#4B1F0F]/10 bg-[#FFF8EC]/60 p-3 flex items-center justify-center overflow-hidden">
          <div
            className="w-full max-w-full [&>svg]:w-full [&>svg]:h-auto [&>svg]:rounded-lg"
            dangerouslySetInnerHTML={{ __html: parsed.sanitized }}
          />
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#4B1F0F]/70 mb-2 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5" />
              <span>Layers ({parsed.layers.length})</span>
            </p>
            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
              {parsed.layers.map((layer, idx) => (
                <div
                  key={layer.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-[#4B1F0F]/10 bg-[#FFF8EC]/40"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleLayer(layer.id)}
                    className="p-1 text-[#4B1F0F]/70 hover:text-[#4B1F0F] cursor-pointer"
                    title={layer.visible ? 'Hide layer' : 'Show layer'}
                  >
                    {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <span className="text-xs font-medium text-[#4B1F0F] truncate flex-1">
                    {layer.label}
                  </span>
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(layer.fill) ? layer.fill : '#4B1F0F'}
                    onChange={(e) => handleRecolorLayer(layer.id, e.target.value)}
                    className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                    title="Recolor layer"
                  />
                  <button
                    type="button"
                    onClick={() => handleMoveLayer(idx, -1)}
                    disabled={idx === 0}
                    className="p-1 text-[#4B1F0F]/60 hover:text-[#4B1F0F] disabled:opacity-30 cursor-pointer"
                    title="Move layer down (back)"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMoveLayer(idx, 1)}
                    disabled={idx === parsed.layers.length - 1}
                    className="p-1 text-[#4B1F0F]/60 hover:text-[#4B1F0F] disabled:opacity-30 cursor-pointer"
                    title="Move layer up (front)"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {parsed.texts.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#4B1F0F]/70 mb-2 flex items-center gap-1.5">
                <Type className="w-3.5 h-3.5" />
                <span>Live SVG Text Copy</span>
              </p>
              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {parsed.texts.map((item) => (
                  <input
                    key={item.index}
                    type="text"
                    value={item.text}
                    onChange={(e) => handleTextEdit(item.index, e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#4B1F0F]/15 bg-white focus:outline-none focus:border-[#4B1F0F]"
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
