import { useId } from "react";

import type { AchievementBadge } from "../lib/types";

type Tier = AchievementBadge["tier"];

const METAL: Record<Tier, { light: string; mid: string; dark: string }> = {
  common: { light: "#ffd9a3", mid: "#c47a33", dark: "#5b3215" },
  uncommon: { light: "#f2fbff", mid: "#9bb9cf", dark: "#38536a" },
  rare: { light: "#fff1b8", mid: "#d9a521", dark: "#6b4600" },
  epic: { light: "#fff8d6", mid: "#f4c542", dark: "#7a4700" },
};

const GEM: Record<string, { light: string; mid: string; dark: string }> = {
  first_review: { light: "#e7fffb", mid: "#4fd1c5", dark: "#0f766e" },
  streak_7: { light: "#e0f3ff", mid: "#38bdf8", dark: "#075985" },
  streak_30: { light: "#fff6cc", mid: "#f59e0b", dark: "#9a3412" },
  streak_100: { light: "#f7e8ff", mid: "#a855f7", dark: "#581c87" },
  reviews_100: { light: "#e7fff0", mid: "#22c55e", dark: "#166534" },
  reviews_1000: { light: "#ffe8f7", mid: "#ec4899", dark: "#831843" },
  first_imported_deck: { light: "#e8fff7", mid: "#34d399", dark: "#065f46" },
  first_media_deck: { light: "#ffe9f4", mid: "#f472b6", dark: "#9d174d" },
  isa_simulator: { light: "#ffe9e5", mid: "#ef4444", dark: "#7f1d1d" },
  perfect_week: { light: "#fff8d5", mid: "#fbbf24", dark: "#92400e" },
  comeback: { light: "#ffe8ee", mid: "#fb7185", dark: "#881337" },
};

function Glyph({ badgeKey }: { badgeKey: string }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 4,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  switch (badgeKey) {
    case "first_review":
      return <path d="M-14 0 L-4 11 L15 -12" {...common} strokeWidth={5} />;
    case "streak_7":
    case "streak_30":
    case "streak_100":
      return (
        <g>
          <path
            d="M0 -18 C9 -8 15 0 15 9 A15 15 0 1 1 -15 9 C-15 0 -9 -8 0 -18Z"
            fill="currentColor"
            opacity={0.95}
          />
          <path
            d="M0 -4 C5 2 8 6 8 11 A8 8 0 1 1 -8 11 C-8 6 -5 2 0 -4Z"
            fill="#fff"
            opacity={0.6}
          />
        </g>
      );
    case "reviews_100":
      return (
        <g>
          <rect
            x={-15}
            y={-13}
            width={21}
            height={28}
            rx={3}
            transform="rotate(-9)"
            {...common}
          />
          <rect x={-4} y={-11} width={21} height={28} rx={3} {...common} />
          <path d="M-1 -2 L8 3 L-1 8" {...common} strokeWidth={3} />
        </g>
      );
    case "reviews_1000":
      return (
        <g>
          <rect
            x={-16}
            y={-13}
            width={19}
            height={25}
            rx={3}
            transform="rotate(-13)"
            {...common}
          />
          <rect
            x={-10}
            y={-15}
            width={19}
            height={25}
            rx={3}
            transform="rotate(-2)"
            {...common}
          />
          <rect x={-3} y={-12} width={20} height={27} rx={3} {...common} />
          <path d="M7 -12 L7 -22 L14 -17 L21 -22 L21 -12" fill="currentColor" />
        </g>
      );
    case "first_imported_deck":
      return (
        <g>
          <path
            d="M-17 -14 L0 -7 L17 -14 L17 13 L0 6 L-17 13 Z"
            {...common}
          />
          <path d="M0 -7 L0 6" {...common} strokeWidth={2.5} />
          <path d="M-10 -8 L-5 -6" {...common} strokeWidth={2.5} />
        </g>
      );
    case "first_media_deck":
      return (
        <g>
          <rect x={-16} y={-13} width={32} height={27} rx={4} {...common} />
          <circle cx={-7} cy={-4} r={3} fill="currentColor" />
          <path d="M-14 10 L-3 0 L5 8 L10 3 L16 10" {...common} strokeWidth={3} />
          <path d="M8 2 L18 8 L8 14 Z" fill="currentColor" opacity={0.9} />
        </g>
      );
    case "isa_simulator":
      return (
        <g>
          <rect x={-14} y={-16} width={28} height={32} rx={4} {...common} />
          <path
            d="M-7 -8 L7 -8 M-7 -1 L4 -1 M-7 6 L0 6"
            {...common}
            strokeWidth={2.5}
          />
          <path d="M2 8 L7 13 L16 3" {...common} strokeWidth={3.5} />
        </g>
      );
    case "perfect_week":
      return (
        <g>
          <path
            d="M-18 9 L-13 -11 L-4 -2 L0 -15 L4 -2 L13 -11 L18 9 Z"
            fill="currentColor"
          />
          <path d="M-18 12 L18 12" {...common} strokeWidth={4} />
          <circle cx={-13} cy={-14} r={2.2} fill="currentColor" />
          <circle cx={0} cy={-19} r={2.2} fill="currentColor" />
          <circle cx={13} cy={-14} r={2.2} fill="currentColor" />
        </g>
      );
    case "comeback":
      return (
        <g>
          <path d="M0 15 L0 -14" {...common} strokeWidth={5} />
          <path d="M-11 -2 L0 -14 L11 -2" {...common} strokeWidth={5} />
          <path d="M-16 12 L-8 8 M16 12 L8 8" {...common} strokeWidth={3} />
        </g>
      );
    default:
      return <circle cx={0} cy={0} r={13} {...common} />;
  }
}

function GlyphOverlay({
  badgeKey,
  x,
  y,
  scale,
}: {
  badgeKey: string;
  x: number;
  y: number;
  scale: number;
}) {
  return (
    <g
      transform={`translate(${x} ${y}) scale(${scale})`}
      color="#ffffff"
      style={{ filter: "drop-shadow(0 3px 4px rgba(0,0,0,0.45))" }}
    >
      <Glyph badgeKey={badgeKey} />
    </g>
  );
}

function WingedShieldBadge({
  badgeKey,
  metal,
  gem,
  size,
  earned,
  className,
}: {
  badgeKey: string;
  metal: { light: string; mid: string; dark: string };
  gem: { light: string; mid: string; dark: string };
  size: number;
  earned: boolean;
  className: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg
      viewBox="0 0 626 329"
      width={size}
      height={(size * 329) / 626}
      aria-hidden="true"
      className={className}
      style={earned ? undefined : { filter: "grayscale(1)", opacity: 0.55 }}
    >
      <defs>
        <linearGradient id={`${uid}-gold`} x2="0.2" y2="1">
          <stop stopColor={metal.light} />
          <stop offset="0.3" stopColor={metal.mid} />
          <stop offset="0.7" stopColor={metal.mid} />
          <stop offset="1" stopColor={metal.dark} />
        </linearGradient>
        <linearGradient id={`${uid}-blue`} x2="0.8" y2="1">
          <stop stopColor={gem.dark} />
          <stop offset="0.45" stopColor={gem.mid} />
          <stop offset="1" stopColor={gem.dark} />
        </linearGradient>
        <linearGradient id={`${uid}-silver`} x2="0.5" y2="1">
          <stop stopColor="#fff" />
          <stop offset="0.5" stopColor={metal.light} />
          <stop offset="1" stopColor={metal.mid} />
        </linearGradient>
        <linearGradient id={`${uid}-gem`} x2="0.3" y2="1">
          <stop stopColor={gem.light} />
          <stop offset="0.4" stopColor={gem.mid} />
          <stop offset="1" stopColor={gem.dark} />
        </linearGradient>
        <radialGradient id={`${uid}-shine`}>
          <stop stopColor="white" />
          <stop offset="0.2" stopColor="#fff" />
          <stop offset="0.5" stopColor={gem.light} />
          <stop offset="1" stopColor={gem.mid} stopOpacity="0" />
        </radialGradient>
      </defs>
      <g stroke="#a74a00" strokeWidth="3" strokeLinejoin="round">
        {/* wings */}
        <g fill={`url(#${uid}-gold)`}>
          <path d="M238 139 Q114 113 67 20 Q52 103 149 143Z" />
          <path d="M230 148 Q105 151 57 92 Q74 161 173 169Z" />
          <path d="M224 159 Q111 189 75 146 Q105 211 183 192Z" />
          <path d="M221 174 Q129 224 91 194 Q123 248 198 209Z" />
          <path d="M224 190 Q155 249 123 227 Q155 268 213 222Z" />
          <path d="M228 204 Q173 264 151 246 Q181 276 226 231Z" />
        </g>
        <g fill={`url(#${uid}-gold)`}>
          <path d="M388 139 Q512 113 559 20 Q574 103 477 143Z" />
          <path d="M396 148 Q521 151 569 92 Q552 161 453 169Z" />
          <path d="M402 159 Q515 189 551 146 Q521 211 443 192Z" />
          <path d="M405 174 Q497 224 535 194 Q503 248 428 209Z" />
          <path d="M402 190 Q471 249 503 227 Q471 268 413 222Z" />
          <path d="M398 204 Q453 264 475 246 Q445 276 400 231Z" />
        </g>
        {/* inner feathers */}
        <g fill={`url(#${uid}-silver)`} stroke="#53638e" strokeWidth="2">
          <path d="M242 120 Q177 93 148 76 Q177 123 231 151Z" />
          <path d="M235 137 Q178 123 157 109 Q177 149 231 166Z" />
          <path d="M228 157 Q180 153 169 141 Q181 180 227 182Z" />
          <path d="M226 176 Q183 183 180 171 Q190 205 228 198Z" />
          <path d="M384 120 Q449 93 478 76 Q449 123 395 151Z" />
          <path d="M391 137 Q448 123 469 109 Q449 149 395 166Z" />
          <path d="M398 157 Q446 153 457 141 Q445 180 399 182Z" />
          <path d="M400 176 Q443 183 446 171 Q436 205 398 198Z" />
        </g>
        {/* shield */}
        <path
          d="M313 49 L401 91 L402 171 L313 269 L224 171 L224 91Z"
          fill={`url(#${uid}-gold)`}
          stroke="#6c3000"
          strokeWidth="7"
        />
        <path
          d="M313 63 L389 99 L389 166 L313 251 L237 166 L237 99Z"
          fill="#07144e"
          stroke="#fff2a0"
          strokeWidth="3"
        />
        <path d="M313 66 L357 100 L313 186 L268 100Z" fill={`url(#${uid}-gem)`} />
        <path d="M268 100 L313 186 L243 164 L243 104Z" fill={`url(#${uid}-blue)`} />
        <path d="M357 100 L383 104 L383 164 L313 186Z" fill={`url(#${uid}-blue)`} />
        <path d="M243 164 L313 186 L313 251 L252 170Z" fill={gem.mid} />
        <path d="M383 164 L313 186 L313 251 L374 170Z" fill={gem.dark} />
        <path d="M313 49 L313 186 L268 100Z" fill={gem.light} opacity=".55" />
        <path d="M313 49 L357 100 L313 186Z" fill={metal.light} opacity=".5" />
        {/* center sparkle */}
        <circle cx="313" cy="186" r="24" fill={`url(#${uid}-shine)`} stroke="none" />
        <path
          d="M313 155 L320 180 L345 186 L320 192 L313 217 L306 192 L281 186 L306 180Z"
          fill="white"
          stroke="none"
        />
        {/* stars */}
        <g fill={`url(#${uid}-gem)`} stroke="#9d4800" strokeWidth="4">
          <path d="M240 229 L253 251 L278 244 L266 267 L280 289 L255 281 L240 304 L234 278 L211 268 L234 258Z" />
          <path d="M386 229 L373 251 L348 244 L360 267 L346 289 L371 281 L386 304 L392 278 L415 268 L392 258Z" />
          <path d="M313 264 L327 286 L350 294 L328 304 L313 326 L298 304 L276 294 L299 286Z" />
        </g>
        <g fill="#fff39b" stroke="#d76b00" strokeWidth="2">
          <path d="M240 247 L245 264 L262 266 L248 276 L251 291 L239 281 L226 291 L231 275 L219 265 L235 264Z" />
          <path d="M386 247 L381 264 L364 266 L378 276 L375 291 L387 281 L400 291 L395 275 L407 265 L391 264Z" />
          <path d="M313 281 L319 296 L334 297 L322 307 L326 318 L313 310 L300 318 L304 307 L292 297 L307 296Z" />
        </g>
      </g>
      <GlyphOverlay badgeKey={badgeKey} x={313} y={166} scale={1.35} />
    </svg>
  );
}

function CrystalBadge({
  badgeKey,
  metal,
  gem,
  size,
  earned,
  className,
}: {
  badgeKey: string;
  metal: { light: string; mid: string; dark: string };
  gem: { light: string; mid: string; dark: string };
  size: number;
  earned: boolean;
  className: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg
      viewBox="0 0 626 417"
      width={size}
      height={(size * 417) / 626}
      aria-hidden="true"
      className={className}
      style={earned ? undefined : { filter: "grayscale(1)", opacity: 0.55 }}
    >
      <defs>
        <linearGradient id={`${uid}-gold`} x2="0.2" y2="1">
          <stop stopColor={metal.light} />
          <stop offset="0.35" stopColor={metal.mid} />
          <stop offset="0.75" stopColor={metal.mid} />
          <stop offset="1" stopColor={metal.dark} />
        </linearGradient>
        <linearGradient id={`${uid}-crystal`} x2="0.8" y2="1">
          <stop stopColor={gem.light} />
          <stop offset="0.35" stopColor={gem.mid} />
          <stop offset="1" stopColor={gem.dark} />
        </linearGradient>
      </defs>
      <g stroke="#a35b12" strokeWidth="4" strokeLinejoin="round">
        {/* wings */}
        <g fill={`url(#${uid}-gold)`}>
          <path d="M198 159 Q112 129 74 31 Q65 105 143 178Z" />
          <path d="M192 175 Q111 161 77 92 Q83 150 155 198Z" />
          <path d="M188 191 Q117 199 88 151 Q103 207 163 217Z" />
          <path d="M428 159 Q514 129 552 31 Q561 105 483 178Z" />
          <path d="M434 175 Q515 161 549 92 Q543 150 471 198Z" />
          <path d="M438 191 Q509 199 538 151 Q523 207 463 217Z" />
        </g>
        <g fill={metal.light} stroke="#d38b22" strokeWidth="3">
          <path d="M191 139 Q158 91 145 79 Q173 87 208 132Z" />
          <path d="M186 158 Q149 122 131 113 Q162 119 203 152Z" />
          <path d="M435 139 Q468 91 481 79 Q453 87 418 132Z" />
          <path d="M440 158 Q477 122 495 113 Q464 119 423 152Z" />
        </g>
        {/* outer circular frame */}
        <circle cx="313" cy="202" r="133" fill={`url(#${uid}-gold)`} stroke="#713b08" strokeWidth="8" />
        <circle cx="313" cy="202" r="113" fill="#683708" stroke="#ffe18a" strokeWidth="6" />
        <circle cx="313" cy="202" r="101" fill="#061b4d" stroke="#dca13d" strokeWidth="5" />
        {/* crystal */}
        <path
          d="M313 104 L381 143 L406 204 L374 267 L313 300 L251 267 L220 204 L245 143Z"
          fill={`url(#${uid}-crystal)`}
          stroke="#b6efff"
          strokeWidth="3"
        />
        <path d="M313 104 L313 204 L245 143Z" fill={gem.light} />
        <path d="M313 104 L381 143 L313 204Z" fill={gem.mid} />
        <path d="M381 143 L406 204 L313 204Z" fill={gem.dark} />
        <path d="M245 143 L313 204 L220 204Z" fill={gem.mid} opacity="0.75" />
        <path d="M313 204 L406 204 L374 267Z" fill={gem.dark} opacity="0.9" />
        <path d="M313 204 L374 267 L313 300Z" fill={gem.mid} />
        <path d="M313 204 L313 300 L251 267Z" fill={gem.dark} opacity="0.85" />
        <path d="M313 204 L251 267 L220 204Z" fill={gem.mid} opacity="0.8" />
        <path d="M245 143 L313 104 L281 176Z" fill="#fff" opacity=".45" stroke="none" />
        {/* ornamental diamonds */}
        <g fill={`url(#${uid}-crystal)`} stroke="#fff0ae" strokeWidth="4">
          <path d="M313 43 L335 66 L313 89 L291 66Z" />
          <path d="M313 316 L338 340 L313 365 L288 340Z" />
          <path d="M184 174 L207 189 L194 211 L173 198Z" />
          <path d="M442 174 L453 198 L432 211 L419 189Z" />
        </g>
        <g fill={`url(#${uid}-gold)`}>
          <path d="M215 275 L243 283 L230 312 L198 329Z" />
          <path d="M411 275 L383 283 L396 312 L428 329Z" />
        </g>
      </g>
      <GlyphOverlay badgeKey={badgeKey} x={313} y={202} scale={1.35} />
    </svg>
  );
}

function EpicCrestBadge({
  badgeKey,
  size,
  earned,
  className,
  glow = false,
}: {
  badgeKey: string;
  size: number;
  earned: boolean;
  className: string;
  glow?: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const metal = METAL.epic;
  return (
    <svg
      viewBox="0 0 626 626"
      width={size}
      height={size}
      aria-hidden="true"
      className={`${className}${glow ? " ultimate-badge-glow" : ""}`}
      style={earned ? undefined : { filter: "grayscale(1)", opacity: 0.55 }}
    >
      <defs>
        <linearGradient id={`${uid}-gold`} x2="0.2" y2="1">
          <stop stopColor={metal.light} />
          <stop offset="0.3" stopColor={metal.mid} />
          <stop offset="0.65" stopColor="#ffae08" />
          <stop offset="1" stopColor={metal.dark} />
        </linearGradient>
        <linearGradient id={`${uid}-bright`} x2="0.2" y2="1">
          <stop stopColor="#fffbd0" />
          <stop offset="0.5" stopColor="#ffca16" />
          <stop offset="1" stopColor="#ed7100" />
        </linearGradient>
        <linearGradient id={`${uid}-gem`} x2="0.7" y2="1">
          <stop stopColor="#fffac0" />
          <stop offset="0.3" stopColor="#ffec50" />
          <stop offset="0.7" stopColor="#ff9a00" />
          <stop offset="1" stopColor="#bd3900" />
        </linearGradient>
        <radialGradient id={`${uid}-glow`}>
          <stop stopColor="#fff" />
          <stop offset="0.2" stopColor="#ffeaa0" />
          <stop offset="1" stopColor="#ffb000" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g stroke="#a85a00" strokeWidth="4" strokeLinejoin="round">
        {/* wings */}
        <g fill={`url(#${uid}-gold)`}>
          <path d="M278 268 Q117 222 94 62 Q67 170 166 287Z" />
          <path d="M264 284 Q115 265 72 119 Q83 230 169 312Z" />
          <path d="M251 303 Q117 309 67 184 Q89 281 175 335Z" />
          <path d="M245 325 Q128 360 87 245 Q115 335 189 359Z" />
          <path d="M249 347 Q149 403 112 299 Q142 378 207 386Z" />
          <path d="M262 367 Q174 430 143 344 Q175 408 231 411Z" />
          <path d="M348 268 Q509 222 532 62 Q559 170 460 287Z" />
          <path d="M362 284 Q511 265 554 119 Q543 230 457 312Z" />
          <path d="M375 303 Q509 309 559 184 Q537 281 451 335Z" />
          <path d="M381 325 Q498 360 539 245 Q511 335 437 359Z" />
          <path d="M377 347 Q477 403 514 299 Q484 378 419 386Z" />
          <path d="M364 367 Q452 430 483 344 Q451 408 395 411Z" />
        </g>
        <g fill={`url(#${uid}-bright)`} stroke="#d98200" strokeWidth="2">
          <path d="M282 261 Q208 212 168 111 Q245 172 295 254Z" />
          <path d="M273 283 Q188 257 132 175 Q218 213 287 278Z" />
          <path d="M260 309 Q184 308 123 236 Q215 258 276 304Z" />
          <path d="M344 261 Q418 212 458 111 Q381 172 331 254Z" />
          <path d="M353 283 Q438 257 494 175 Q408 213 339 278Z" />
          <path d="M366 309 Q442 308 503 236 Q411 258 350 304Z" />
        </g>
        {/* central crest */}
        <path
          d="M313 49 L350 119 L396 155 L421 236 L393 340 L313 419 L233 340 L205 236 L230 155 L276 119Z"
          fill={`url(#${uid}-gold)`}
          stroke="#ffeb83"
          strokeWidth="5"
        />
        {/* flame crown */}
        <g fill={`url(#${uid}-bright)`}>
          <path d="M313 45 Q282 100 291 146 Q313 127 313 93 Q333 129 336 151 Q356 93 313 45Z" />
          <path d="M281 112 Q250 148 275 187 Q288 155 281 112Z" />
          <path d="M345 112 Q376 148 351 187 Q338 155 345 112Z" />
          <path d="M270 164 Q239 194 278 225 Q280 193 270 164Z" />
          <path d="M356 164 Q387 194 348 225 Q346 193 356 164Z" />
        </g>
        {/* gem frame */}
        <path
          d="M313 225 L382 256 L367 335 L313 379 L259 335 L244 256Z"
          fill={`url(#${uid}-gem)`}
          stroke="#fff2a0"
          strokeWidth="6"
        />
        <path d="M313 240 L359 263 L347 326 L313 356 L279 326 L267 263Z" fill="#ffb500" stroke="#c46b00" strokeWidth="3" />
        <path d="M313 240 L313 301 L267 263Z" fill="#fff7a0" />
        <path d="M313 240 L359 263 L313 301Z" fill="#ffe44e" />
        <path d="M267 263 L313 301 L279 326Z" fill="#ffbd00" />
        <path d="M359 263 L313 301 L347 326Z" fill="#ff9100" />
        <path d="M279 326 L313 301 L313 356Z" fill="#e77c00" />
        <path d="M347 326 L313 301 L313 356Z" fill="#ffb900" />
        {/* lower ornament */}
        <path d="M313 372 L385 401 L363 470 L313 535 L263 470 L241 401Z" fill={`url(#${uid}-gold)`} />
        <path d="M313 392 L350 415 L313 451 L276 415Z" fill="#ffdf4b" />
        <path d="M276 415 L313 451 L313 500 L277 463Z" fill="#e78a00" />
        <path d="M350 415 L313 451 L313 500 L349 463Z" fill="#ffc000" />
        <path d="M313 451 L313 535 L277 463Z" fill="#ffb000" />
        <path d="M313 451 L313 535 L349 463Z" fill="#d66b00" />
      </g>
      {glow ? (
        <circle
          cx="313"
          cy="300"
          r="250"
          fill={`url(#${uid}-glow)`}
          className="ultimate-badge-aura"
        />
      ) : null}
      <circle cx="313" cy="300" r="90" fill={`url(#${uid}-glow)`} />
      <g fill="#fff5bb">
        <path d="M313 268 L322 291 L345 300 L322 309 L313 332 L304 309 L281 300 L304 291Z" />
        <circle cx="313" cy="300" r="8" />
      </g>
      <g fill="#fff7d0">
        <path d="M313 20 L318 38 L336 44 L318 50 L313 69 L307 50 L290 44 L307 38Z" />
        <circle cx="104" cy="146" r="4" />
        <circle cx="522" cy="146" r="4" />
        <circle cx="180" cy="92" r="3" />
        <circle cx="446" cy="92" r="3" />
      </g>
      <GlyphOverlay badgeKey={badgeKey} x={313} y={300} scale={1.45} />
    </svg>
  );
}

export function BadgeMedal({
  badgeKey,
  tier,
  earned = true,
  size = 76,
  className = "",
  glow = false,
}: {
  badgeKey: string;
  tier: Tier;
  earned?: boolean;
  size?: number;
  className?: string;
  glow?: boolean;
}) {
  const gem = GEM[badgeKey] ?? GEM.first_review;
  const metal = METAL[tier];
  const design =
    tier === "epic"
      ? "crest"
      : badgeKey === "streak_7" ||
          badgeKey === "streak_30" ||
          badgeKey === "reviews_1000" ||
          badgeKey === "perfect_week"
        ? "crystal"
        : "shield";

  if (design === "crest") {
    return (
      <EpicCrestBadge
        badgeKey={badgeKey}
        size={size}
        earned={earned}
        className={className}
        glow={glow && earned}
      />
    );
  }
  if (design === "crystal") {
    return (
      <CrystalBadge
        badgeKey={badgeKey}
        metal={metal}
        gem={gem}
        size={size}
        earned={earned}
        className={className}
      />
    );
  }
  return (
    <WingedShieldBadge
      badgeKey={badgeKey}
      metal={metal}
      gem={gem}
      size={size}
      earned={earned}
      className={className}
    />
  );
}
