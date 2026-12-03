import { useEffect, useRef } from "react";

const W = 250;
const H = 350;
const N = 240;
const PALETTE = {
  gold: ["#ffc23d", "#fff3b0"],
  cyan: ["#00bcff", "#a9f6ff"],
  blue: ["#326cff", "#b5ccff"],
  pink: ["#ff16b7", "#ffc3ee"],
  violet: ["#ad36ff", "#e4c7ff"],
} as const;
type Colors = (typeof PALETTE)[keyof typeof PALETTE];
type Particle = { x: number; y: number; life: number; age: number; vx: number; vy: number; r: number; phase: number; bright: number; colors: Colors };

/** Lien astral V5: the original Duo frame is rendered separately above this layer. */
export function DuoAstralEffect({ cardId }: { cardId: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || typeof Path2D === "undefined" || typeof CanvasRenderingContext2D === "undefined") return;
    const c = canvas.getContext("2d");
    if (!c) return;
    const gojo = cardId === "duo-gojo-sukuna";
    const solarDuo = cardId === "duo-escanor-merlin";
    const romanticDuo = cardId === "duo-tohru-kyo";

    const layouts: Record<string, {
      path: string;
      faces: [number, number, number, number][];
      junction: [number, number];
    }> = {
  "duo-deku-katsuki": {
  "path": "M-5.00 355.00 L-5.00 252.50 L10.00 242.50 L12.00 227.50 L21.50 218.50 L33.00 211.50 L42.00 202.50 L39.00 190.00 L31.50 177.00 L24.50 162.00 L24.50 150.50 L31.00 139.00 L40.00 129.50 L43.00 123.50 L39.00 115.50 L34.50 108.50 L21.50 103.50 L28.00 97.00 L21.50 92.00 L30.00 85.00 L19.50 75.50 L32.50 78.00 L27.00 69.00 L37.00 71.50 L33.00 59.50 L43.50 65.00 L50.50 55.50 L42.50 49.50 L56.00 52.00 L60.00 42.00 L67.50 49.00 L74.00 36.00 L79.50 47.00 L88.50 32.00 L85.00 52.00 L95.00 47.00 L94.00 60.00 L107.00 55.00 L103.50 67.50 L117.00 66.50 L110.50 77.00 L124.00 82.00 L114.50 90.50 L122.50 98.00 L132.50 92.00 L142.00 85.50 L136.00 79.00 L150.00 74.50 L143.00 64.00 L153.50 66.00 L146.50 54.00 L160.50 56.00 L153.50 37.00 L169.50 45.50 L174.00 26.50 L183.50 38.50 L198.00 23.50 L200.00 38.00 L215.00 29.50 L211.50 46.50 L225.00 42.00 L218.50 53.50 L237.00 51.50 L226.50 62.50 L240.00 71.00 L227.50 75.50 L236.50 86.00 L224.50 86.00 L232.00 96.00 L220.00 94.00 L223.00 109.00 L213.00 103.00 L210.50 114.50 L206.50 125.00 L210.50 134.00 L215.00 145.50 L228.00 152.50 L240.00 162.00 L250.00 174.50 L255.00 177.50 L255.00 257.00 L232.00 259.50 L229.00 278.00 L217.00 296.50 L208.00 313.00 L213.00 331.00 L223.50 355.00 Z",
  "faces": [
    [
      67,
      117,
      29,
      25
    ],
    [
      188,
      100,
      25,
      27
    ]
  ],
  "junction": [
    133,
    216
  ]
},
  "duo-gon-kirua": {
  "path": "M-5 355 L-5 297 L7 287 L16 271 L8 252 L12 233 L15 219 L26 207 L17 202 L7 190 L8 173 L16 161 L18 147 L29 134 L43 123 L46 114 L39 101 L10 83 L36 88 L12 63 L37 73 L20 40 L53 52 L43 30 L62 49 L59 15 L88 42 L100 61 L108 27 L115 59 L125 49 L119 82 L113 99 L116 112 L109 128 L101 142 L103 154 L99 164 L109 161 L121 165 L125 173 L120 185 L113 197 L103 203 L93 204 L88 222 L100 230 L109 239 L120 250 L137 266 L153 282 L157 300 L146 312 L130 324 L119 350 L98 355 L99 333 L110 309 L115 300 L101 291 L78 281 L65 285 L56 278 L43 298 L38 315 L28 338 L25 355 Z M130 255 L134 244 L130 232 L134 221 L128 210 L133 198 L127 185 L124 170 L123 151 L125 135 L133 121 L144 106 L144 94 L137 99 L143 86 L128 83 L138 72 L126 67 L141 61 L129 53 L148 48 L137 37 L157 40 L150 25 L169 32 L167 16 L183 28 L194 7 L207 32 L211 20 L218 37 L234 28 L225 47 L241 43 L233 57 L245 63 L226 70 L238 81 L222 79 L219 94 L214 106 L209 113 L221 110 L218 100 L225 94 L233 96 L238 104 L245 111 L245 121 L238 132 L228 144 L208 153 L195 164 L202 180 L221 183 L239 183 L255 187 L255 236 L238 244 L229 255 L227 268 L245 282 L255 285 L255 308 L232 300 L211 291 L196 281 L193 265 L201 246 L204 235 L193 242 L178 262 L157 274 L148 272 Z",
  "faces": [
    [
      80,
      122,
      35,
      29
    ],
    [
      180,
      91,
      34,
      27
    ]
  ],
  "junction": [
    125,
    198
  ]
},

  "duo-goku-vegeta": {
    path: "M21 301 L34 292 L41 280 L41 250 L41 240 L44 231 L43 218 L37 204 L36 188 L40 156 L41 144 L43 138 L34 136 L27 139 L23 134 L22 126 L28 117 L34 108 L40 102 L47 98 L54 94 L59 89 L58 85 L53 79 L51 71 L52 64 L51 53 L56 42 L61 37 L59 51 L68 38 L76 32 L79 40 L92 30 L94 44 L101 40 L99 50 L108 47 L101 58 L108 54 L103 65 L98 72 L101 78 L92 79 L96 85 L83 84 L84 90 L93 94 L99 100 L102 107 L98 118 L91 126 L82 132 L77 143 L81 159 L84 176 L91 191 L96 203 L91 207 L93 218 L99 230 L100 245 L105 247 L105 278 L106 288 L110 301 L107 307 L100 312 L94 309 L90 300 L90 286 L84 274 L78 258 L77 244 L72 229 L66 213 L65 201 L59 216 L57 229 L56 240 L62 246 L58 258 L55 274 L50 286 L47 297 L39 301 L29 306 Z M110 319 L113 301 L115 285 L114 270 L115 257 L111 250 L116 240 L113 230 L121 217 L128 207 L120 195 L131 201 L116 190 L132 192 L139 176 L144 157 L147 143 L144 139 L139 146 L130 147 L120 140 L114 132 L113 121 L116 108 L119 94 L125 83 L130 78 L121 76 L133 69 L147 63 L138 60 L129 53 L141 49 L124 43 L140 37 L142 24 L151 35 L157 36 L151 19 L163 25 L163 10 L175 18 L181 25 L193 13 L186 30 L198 29 L191 42 L203 35 L198 48 L190 54 L201 58 L187 60 L186 66 L178 70 L175 77 L182 80 L191 82 L197 91 L200 102 L198 114 L197 122 L202 130 L210 134 L215 128 L219 130 L222 134 L228 136 L231 140 L227 146 L220 151 L212 149 L205 144 L194 140 L194 156 L199 180 L201 202 L200 220 L205 238 L207 249 L200 258 L201 281 L205 288 L211 295 L220 306 L222 311 L206 312 L193 308 L184 303 L182 288 L179 280 L176 261 L168 259 L164 251 L166 232 L162 215 L161 203 L156 219 L158 235 L153 247 L151 255 L144 260 L137 277 L133 289 L129 303 L124 318 L116 325 Z",
    faces: [
      [67, 74, 25, 27],
      [168, 61, 26, 29],
    ],
    junction: [116, 180],
  },

    "duo-naruto-sasuke": {
      path: "M100 355 L97 339 L91 331 L89 311 L86 294 L77 278 L73 264 L74 281 L80 299 L80 319 L68 330 L62 340 L55 339 L54 334 L64 323 L69 313 L62 301 L57 277 L52 256 L49 244 L44 234 L41 222 L43 211 L48 196 L41 187 L45 175 L39 172 L42 164 L48 161 L24 158 L22 154 L31 148 L43 150 L55 147 L61 140 L51 131 L46 126 L43 124 L39 118 L38 110 L42 102 L49 98 L54 100 L57 108 L56 117 L58 123 L63 118 L75 110 L81 103 L79 96 L77 89 L78 80 L74 75 L81 70 L70 70 L80 63 L72 58 L86 56 L85 48 L99 52 L101 43 L108 51 L120 46 L118 53 L127 51 L118 39 L127 34 L122 24 L139 28 L136 19 L155 27 L169 34 L175 44 L178 55 L176 65 L173 69 L175 75 L170 78 L175 78 L176 91 L183 96 L201 97 L202 102 L218 105 L236 109 L255 107 L255 122 L235 120 L216 123 L201 121 L201 130 L188 128 L183 135 L190 145 L191 154 L186 165 L185 181 L191 197 L193 214 L187 229 L183 245 L178 264 L173 283 L177 303 L182 322 L178 337 L166 350 L157 350 L155 342 L159 325 L157 309 L152 290 L145 268 L139 253 L132 249 L133 271 L130 286 L130 304 L126 318 L125 333 L128 355 Z",
      faces: [
        [101, 95, 25, 30],
        [164, 64, 22, 27],
      ],
      junction: [124, 160],
    },

    "duo-tanjiro-nezuko": {
      path: "M8 355 L4 337 L8 323 L0 308 L5 291 L0 274 L7 255 L4 239 L0 225 L9 207 L3 194 L0 181 L4 167 L12 157 L16 147 L20 133 L23 119 L23 99 L27 83 L34 68 L47 58 L62 53 L77 53 L91 58 L96 59 L96 50 L103 54 L106 64 L113 60 L109 72 L114 84 L117 103 L120 119 L129 133 L136 145 L139 130 L143 125 L145 112 L139 107 L139 91 L128 86 L136 77 L126 73 L136 65 L131 60 L137 47 L140 37 L140 17 L151 28 L164 21 L179 19 L189 16 L199 24 L211 23 L207 30 L222 33 L216 40 L230 47 L224 52 L241 64 L230 68 L236 80 L226 80 L230 92 L219 96 L225 104 L212 106 L209 118 L207 128 L219 135 L234 145 L242 157 L247 176 L247 200 L244 217 L247 236 L241 253 L236 270 L232 286 L240 302 L246 322 L255 355 Z",
      faces: [
        [73, 113, 37, 39],
        [176, 88, 36, 41],
        [126, 211, 27, 21],
      ],
      junction: [134, 153],
    },

    "duo-luffy-zoro": {
      path: "M78 355 L80 342 L79 324 L73 309 L67 294 L59 277 L53 266 L45 258 L39 267 L41 282 L47 298 L51 312 L58 325 L57 333 L47 337 L36 340 L29 334 L30 327 L39 318 L34 304 L28 289 L20 277 L13 269 L8 257 L10 245 L17 232 L25 216 L35 199 L43 182 L46 170 L56 163 L61 157 L46 155 L34 151 L25 147 L21 141 L20 133 L23 126 L28 123 L33 125 L39 131 L41 137 L49 140 L61 140 L62 127 L66 116 L73 105 L70 99 L62 95 L57 90 L54 84 L48 86 L43 81 L45 73 L42 65 L46 58 L44 50 L50 44 L53 35 L61 38 L65 29 L72 32 L79 25 L88 26 L94 19 L103 23 L105 33 L101 43 L108 47 L105 55 L98 64 L91 71 L91 79 L86 88 L88 96 L99 102 L105 113 L110 124 L112 141 L111 155 L105 166 L99 173 L97 184 L99 197 L101 213 L100 225 L96 234 L101 245 L105 254 L102 266 L96 272 L93 290 L96 309 L98 331 L103 355 Z M118 355 L120 337 L125 324 L128 315 L116 312 L105 308 L97 302 L100 290 L108 277 L115 264 L124 248 L132 231 L140 214 L148 196 L156 182 L154 170 L146 165 L141 156 L137 147 L132 136 L135 125 L135 113 L138 101 L144 91 L152 82 L161 79 L169 77 L170 69 L167 62 L165 57 L168 50 L166 45 L173 46 L174 40 L180 42 L184 37 L190 41 L196 38 L200 43 L206 42 L205 49 L211 51 L208 59 L207 68 L201 79 L196 85 L200 93 L207 105 L212 119 L218 137 L219 149 L215 154 L222 157 L229 158 L234 151 L239 152 L243 162 L242 173 L234 180 L239 193 L246 205 L255 214 L255 287 L246 302 L235 311 L225 322 L213 332 L196 339 L184 337 L174 329 L169 324 L160 331 L153 341 L149 355 Z",
      faces: [
        [73, 82, 24, 24],
        [188, 69, 24, 27],
      ],
      junction: [128, 132],
    },
  "duo-meliodas-ban": {
  "path": "M66 355 L69 337 L57 333 L54 323 L58 307 L63 289 L-5 245 L-5 231 L73 281 L80 282 L80 267 L83 252 L70 241 L52 229 L39 222 L31 210 L25 197 L28 183 L35 177 L29 168 L18 175 L24 162 L7 167 L0 159 L17 151 L24 136 L11 144 L20 129 L0 124 L0 112 L18 116 L33 99 L19 95 L17 86 L36 91 L55 81 L62 79 L48 73 L30 75 L25 78 L35 71 L49 70 L66 77 L66 65 L57 53 L44 44 L30 48 L35 42 L47 40 L59 44 L70 58 L73 77 L81 65 L89 62 L98 68 L96 59 L87 60 L102 47 L84 47 L109 35 L90 35 L114 24 L106 19 L125 22 L118 5 L140 11 L130 -5 L163 -5 L169 11 L178 1 L174 18 L189 10 L183 26 L191 23 L183 39 L187 56 L192 69 L184 75 L184 86 L210 74 L210 67 L217 60 L225 58 L234 60 L239 57 L255 54 L255 91 L239 96 L224 90 L212 85 L185 97 L185 105 L203 106 L211 109 L218 130 L233 139 L241 150 L255 158 L255 355 Z",
  "faces": [
    [
      76,
      166,
      38,
      35
    ],
    [
      159,
      53,
      35,
      30
    ]
  ],
  "junction": [
    150,
    244
  ]
},
  "duo-shinra-arthur": {
    "path": "M-7.09 365.25 L-7.09 265.96 L2.84 250.00 L12.41 234.75 L23.05 220.92 L33.69 206.38 L36.88 197.52 L28.01 196.45 L18.79 198.94 L17.38 194.68 L23.76 187.59 L32.27 183.33 L42.55 181.56 L50.35 175.53 L53.55 172.34 L48.58 164.54 L43.97 156.38 L41.13 148.23 L39.36 136.17 L40.78 123.40 L45.39 130.14 L46.45 122.70 L50.00 115.96 L53.19 120.21 L62.41 114.18 L66.67 114.89 L76.60 105.67 L75.18 113.83 L83.33 112.06 L80.85 119.86 L89.01 120.21 L106.74 125.18 L98.58 135.46 L107.09 135.82 L98.94 142.55 L106.03 143.62 L98.58 150.00 L103.90 152.48 L96.81 155.32 L106.03 156.03 L114.89 160.64 L119.15 168.09 L123.05 158.51 L131.56 142.91 L137.94 141.84 L146.10 145.39 L150.35 137.59 L157.09 130.50 L162.77 121.99 L169.86 118.79 L162.41 116.31 L155.32 120.92 L157.09 113.83 L163.48 109.93 L171.28 108.16 L167.02 103.90 L158.16 101.06 L168.09 98.94 L176.95 100.71 L184.40 103.90 L189.36 110.28 L188.65 115.60 L184.75 118.79 L195.04 122.34 L203.55 129.43 L208.87 137.94 L209.22 148.94 L206.03 158.51 L202.13 166.67 L205.32 170.57 L209.22 180.14 L218.44 184.04 L226.95 190.43 L232.62 195.39 L223.76 196.45 L215.60 196.10 L210.64 198.58 L217.73 211.35 L226.24 224.82 L236.88 242.55 L246.45 257.80 L257.09 269.50 L257.09 365.25 Z",
    "faces": [
      [
        69,
        153,
        27,
        24
      ],
      [
        185,
        153,
        28,
        27
      ]
    ],
    "junction": [
      123,
      194
    ]
  },
  "duo-all-for-one-all-might": {
  "path": "M-10.00 357.50 L-10.00 245.00 L0.00 244.00 L12.50 245.00 L33.00 252.00 L39.00 269.00 L50.50 286.50 L50.00 301.50 L58.50 312.50 L51.50 337.50 L49.00 357.50 L205.50 357.50 L196.50 331.50 L185.50 311.00 L181.50 300.50 L188.00 287.50 L198.00 273.00 L207.00 246.00 L229.00 244.00 L250.00 247.00 L260.00 247.00 L260.00 204.50 L250.00 201.00 L235.50 200.00 L218.50 191.00 L206.50 182.50 L197.00 177.00 L184.50 179.00 L170.50 182.50 L164.50 178.50 L175.50 173.50 L170.00 169.00 L185.50 156.50 L173.50 159.50 L179.50 138.50 L169.00 145.00 L175.50 130.00 L180.00 125.00 L168.00 126.00 L160.00 133.00 L161.50 118.00 L154.00 125.50 L151.00 104.50 L145.00 121.00 L139.00 108.50 L133.00 119.50 L141.50 103.00 L130.50 108.50 L128.00 97.50 L123.50 112.00 L118.50 115.00 L115.50 123.50 L106.50 117.50 L97.50 117.00 L106.50 122.50 L95.00 125.50 L87.00 132.50 L79.00 127.50 L71.50 125.50 L57.50 135.00 L63.50 146.00 L58.00 156.50 L63.50 166.00 L59.00 176.50 L46.00 182.50 L36.50 187.00 L22.00 184.50 L10.50 189.50 L0.00 196.00 L-10.00 200.00 Z",
  "faces": [
    [
      104,
      170,
      24,
      38
    ],
    [
      134,
      203,
      21,
      37
    ],
    [
      73,
      45,
      49,
      23
    ],
    [
      187,
      69,
      53,
      24
    ]
  ],
  "junction": [
    123,
    266
  ]
},

  "duo-kaneki-rize": {
  "path": "M26 355 L25 333 L27 323 L40 314 L32 305 L27 291 L25 278 L29 269 L40 263 L43 251 L47 237 L53 225 L64 213 L79 205 L94 196 L102 188 L94 192 L82 194 L73 190 L65 185 L61 174 L53 167 L44 169 L39 177 L29 181 L35 173 L27 174 L23 167 L24 158 L15 154 L22 151 L21 139 L20 128 L23 116 L29 108 L32 102 L28 94 L24 80 L22 65 L21 50 L22 36 L25 24 L31 12 L39 -5 L86 -5 L98 9 L105 18 L119 23 L132 27 L144 33 L149 28 L150 21 L146 16 L139 14 L132 18 L138 12 L147 14 L154 20 L155 30 L152 36 L165 34 L175 39 L185 45 L191 55 L193 69 L201 72 L211 78 L218 87 L221 98 L214 106 L226 106 L239 110 L255 120 L255 355 Z",
  "faces": [
    [
      65,
      61,
      29,
      27
    ],
    [
      76,
      158,
      36,
      34
    ]
  ],
  "junction": [
    109,
    196
  ]
},
};

    const layout = layouts[cardId];

    let seed = 9382;
    let auraTime = 0;
    const rnd = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    // Shared Duo aura, with face-safe particle placement.
    const face = (x: number, y: number) => {
      if (romanticDuo) {
        return ((x - 65) / 57) ** 2 + ((y - 75) / 70) ** 2 < 1.25
          || ((x - 198) / 55) ** 2 + ((y - 145) / 65) ** 2 < 1.25
          || ((x - 80) / 25) ** 2 + ((y - 210) / 30) ** 2 < 1.25;
      }
      if (solarDuo) {
        return ((x - 98) / 28) ** 2 + ((y - 40) / 33) ** 2 < 1.25
          || ((x - 174) / 28) ** 2 + ((y - 94) / 31) ** 2 < 1.25;
      }

      if (layout) {
        return layout.faces.some(([cx, cy, rx, ry]) =>
          ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1
        );
      }

      return gojo
        ? ((x - 62) / 31) ** 2 + ((y - 112) / 33) ** 2 < 1.25
          || ((x - 167) / 33) ** 2 + ((y - 67) / 34) ** 2 < 1.25
        : x > 32 && x < 218 && y > 25 && y < 150;
    };

    function spawn(initial = false): Particle {
      let x: number, y: number;
      do {
        const edge = rnd() < .42;
        x = edge ? (rnd() < .5 ? 10 + rnd() * 40 : 200 + rnd() * 40) : 12 + rnd() * 226;
        y = 12 + rnd() * 326;
      } while (face(x, y));
      const life = 3 + rnd() * 3.8;
      const age = initial ? rnd() * life : 0;
      const ang = rnd() * Math.PI * 2;
      const vx = Math.cos(ang) * (3 + rnd() * 6);
      const vy = Math.sin(ang) * (3 + rnd() * 6) - 2;
      const r = rnd() < .24 ? 2.1 + rnd() * 1.1 : 1.2 + rnd() * 1.1;
      const phase = rnd() * Math.PI * 2;
      const bright = .9 + rnd() * .1;
      const roll = rnd();
      const colors = solarDuo || romanticDuo
        ? (x < W / 2 ? PALETTE.cyan : PALETTE.pink)
        : roll < .08 ? PALETTE.gold : x < W / 2
        ? (roll < .55 ? PALETTE.cyan : PALETTE.blue)
        : (roll < .55 ? PALETTE.pink : PALETTE.violet);
      return { x, y, life, age, vx, vy, r, phase, bright, colors };
    }
    const particles = Array.from({ length: N }, () => spawn(true));
    const silhouette = new Path2D(
      layout?.path ?? (romanticDuo
        ? "M-8.5 354 L-8.5 127.3 L14.8 121.6 L25 113.6 L31.2 104.5 L26.1 93.2 L19.9 81.2 L17 68.8 L16.5 55.7 L19.9 43.2 L26.7 34.1 L37.5 25.6 L49.4 21.6 L64.8 21 L78.4 24.4 L88.6 31.2 L98.9 41.5 L105.7 51.7 L108.5 64.2 L106.2 73.9 L100 85.8 L94.3 97.7 L88.6 109.1 L92 122.2 L102.8 131.8 L117 140.9 L133 152.8 L141.5 161.4 L145.5 173.9 L146 189.8 L144.3 207.4 L144.9 228.4 L152.8 223.3 L160.8 210.2 L168.2 194.9 L169.9 185.8 L159.1 181.2 L150 176.1 L145.5 170.5 L146 165.3 L152.3 156.2 L155.7 148.3 L152.8 143.8 L156.8 137.5 L158 125.6 L164.2 115.3 L173.3 105.1 L160.2 106.8 L153.4 109.1 L161.9 100 L173.3 94.3 L187.5 90.3 L201.1 90.3 L215.3 93.2 L227.8 98.3 L238.1 104.5 L252.8 110.2 L252.8 354 Z"
        : gojo ? "M10.55 358.4 L28.05 318.5 Q37.85 301 45.55 288.4 L44.15 278.6 Q46.25 259 53.95 245.7 L54.65 229.6 Q44.85 225.4 37.15 220.5 L17.55 230.3 L7.05 217.7 L7.75 200.9 L2.85 194.6 L13.35 182 L27.35 179.2 L41.35 186.9 L51.15 182 Q51.15 157.5 60.25 145.6 L56.05 141.4 L42.75 131.6 L35.75 118.3 L32.25 100.8 L20.35 93.1 L27.35 80.5 L23.15 74.9 L37.15 74.2 L33.65 66.5 L49.75 67.9 L56.05 58.1 L63.05 66.5 L74.95 61.6 L82.65 69.3 L95.25 63 L92.45 54.6 L99.45 49.7 L92.45 46.2 L107.15 39.9 L99.45 35.7 L115.55 30.1 L108.55 23.8 L127.45 26.6 L121.15 17.5 L140.75 21.7 L148.45 14 L158.95 27.3 L163.85 16.8 L172.25 34.3 L182.75 39.9 L179.95 50.4 L189.75 51.8 L187.65 61.6 L196.05 72.8 L191.15 83.3 L180.65 88.9 L185.55 98 L199.55 98.7 L200.95 112.7 L196.75 125.3 L212.85 137.9 L219.85 156.1 L231.05 167.3 L238.75 167.3 L247.85 181.3 L246.45 203 L236.65 216.3 L231.75 233.1 L235.95 248.5 L238.75 268.1 L234.55 291.9 L238.75 307.3 L233.15 319.9 L247.85 358.4 Z" : "M18 350 C25 317 16 255 18 178 S14 69 37 37 Q62 10 92 19 L125 33 Q153 9 188 19 Q235 29 234 95 L236 251 Q232 311 243 350 Z")
    );
    const outside = new Path2D();
    outside.rect(0, 0, W, H);
    outside.addPath(silhouette);

    function gradient(ctx: CanvasRenderingContext2D, alpha = 1, light = false) {
      const g = ctx.createLinearGradient(0, 0, W, 0);
      const colors = romanticDuo
        ? [[0,221,255],[52,134,255],[155,92,255],[230,41,217],[255,64,140]]
        : light ? [[139,237,255],[67,164,255],[255,220,122],[255,119,216],[218,143,255]] : [[0,167,255],[49,85,255],[255,176,49],[255,0,155],[150,35,255]];
      const stops = [0,.36,.53,.70,1];
      colors.forEach((v, i) => g.addColorStop(stops[i]!, `rgba(${v.join(",")},${alpha})`));
      return g;
    }
    const halo = document.createElement("canvas");
    halo.width = 500;
    halo.height = 700;
    const hc = halo.getContext("2d");
    if (!hc) return;
    hc.scale(2, 2);
    hc.save();
    hc.clip(outside, "evenodd");
    hc.lineJoin = "round";
    hc.lineCap = "round";
    const haloLayers = romanticDuo
      ? [[45,.32,12],[25,.39,6],[12,.66,3],[4,.95,1.3]] as const
      : [[45,.32,12],[25,.39,6],[12,.66,3],[4,.95,1.3]] as const;

    for (const [width, alpha, blur] of haloLayers) {
      hc.filter = `blur(${blur * 2}px)`;
      hc.strokeStyle = gradient(hc, alpha, width === 4);
      hc.lineWidth = width;
      hc.stroke(silhouette);
    }


    hc.restore();

    const sprites = new Map<string, HTMLCanvasElement>();
    function sprite(colors: Colors) {
      const key = colors.join(",");
      const existing = sprites.get(key);
      if (existing) return existing;
      const im = document.createElement("canvas");
      im.width = im.height = 96;
      const ctx = im.getContext("2d");
      if (!ctx) return im;
      const g = ctx.createRadialGradient(48,48,0,48,48,46);
      g.addColorStop(0, colors[0]);
      g.addColorStop(.24, colors[0] + "b0");
      g.addColorStop(1, colors[0] + "00");
      ctx.globalAlpha = .92;
      ctx.fillStyle = g;
      ctx.fillRect(0,0,96,96);
      ctx.globalAlpha = 1;
      ctx.fillStyle = colors[1];
      ctx.beginPath();
      ctx.arc(48,48,12.1,0,Math.PI*2);
      ctx.fill();
      sprites.set(key, im);
      return im;
    }

    // Cache gradients in card coordinates (the canvas always has 2x resolution).
    c.setTransform(2,0,0,2,0,0);
    const baseGradient = gradient(c);
    const lightGradient = gradient(c, 1, true);
    function drawAura(ctx: CanvasRenderingContext2D) {
      const t = auraTime;

      if (solarDuo) {
        ctx.save();
        ctx.globalAlpha = .8 + .2 * Math.sin(t * 1.5);

        for (const [x, y, color] of [
          [0, 165, "0,221,255"],
          [250, 195, "255,54,183"],
        ] as const) {
          const g = ctx.createRadialGradient(x, y, 0, x, y, 115);
          g.addColorStop(0, `rgba(${color},.42)`);
          g.addColorStop(.4, `rgba(${color},.18)`);
          g.addColorStop(1, `rgba(${color},0)`);
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, W, H);
        }

        ctx.restore();
        return;
      }

      ctx.save();
      ctx.globalAlpha = .80 + .20 * Math.sin(t * 1.65);
      ctx.drawImage(halo,0,0,W,H);
      ctx.restore();
      ctx.save();
      ctx.clip(outside, "evenodd");
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const [w, light, alpha, pattern, offset] of [
        [18,false,.16,[42,31,16,24],-t*24],
        [8,false,.44,[34,70,12,29],-t*38],
        [2.5,true,.87,[15,88,5,37],-t*38],
        [3.5,true,.70,[6,19,24,46],t*27],
      ] as [number, boolean, number, number[], number][]) {
        ctx.strokeStyle = light ? lightGradient : baseGradient;
        ctx.lineWidth = w;
        ctx.globalAlpha = alpha;
        ctx.setLineDash(pattern);
        ctx.lineDashOffset = offset;
        ctx.stroke(silhouette);
      }
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = .48 + .18 * Math.sin(t * 2);
      ctx.strokeStyle = lightGradient;
      ctx.lineWidth = .85;
      ctx.lineJoin = "round";
      ctx.stroke(silhouette);
      ctx.restore();
      // Soft gold junction, below the face-safe region.
      ctx.save();
      const x = layout?.junction[0] ?? 135, y = layout?.junction[1] ?? 177, rad = 23 + 4 * Math.sin(t * 2);
      const g = ctx.createRadialGradient(x,y,0,x,y,rad);
      g.addColorStop(0,"rgba(255,230,155,.22)");
      g.addColorStop(.4,"rgba(255,164,58,.14)");
      g.addColorStop(1,"rgba(255,164,58,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x-rad,y-rad,2*rad,2*rad);
      ctx.restore();
    }
    function draw(ctx: CanvasRenderingContext2D) {
      ctx.setTransform(2,0,0,2,0,0);
      ctx.clearRect(0,0,W,H);
      drawAura(ctx);
      for (const p of particles) {
        if (face(p.x,p.y) || p.x < 5 || p.x > 245 || p.y < 5 || p.y > 345) continue;
        const q = p.age / p.life;
        const edge = Math.min(1,(p.x-5)/10,(245-p.x)/10,(p.y-5)/10,(345-p.y)/10);
        const a = Math.pow(Math.sin(Math.PI*q),.45)*p.bright*edge;
        if (a <= 0) continue;
        const size = p.r*(.88+.12*Math.sin(p.phase+p.age*2))*7.9;
        ctx.globalAlpha = a;
        ctx.drawImage(sprite(p.colors),p.x-size/2,p.y-size/2,size,size);
      }
      ctx.globalAlpha = 1;
    }
    function update(dt: number) {
      auraTime += dt;
      particles.forEach((p, i) => {
        p.age += dt;
        if (p.age >= p.life) { particles[i] = spawn(); return; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      });
    }

    let frame = 0;
    let last = 0;
    let visible = typeof IntersectionObserver === "undefined";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const tick = (now: number) => {
      frame = 0;
      if (!visible || reduced.matches || document.hidden) return;
      // Cap the drawing rate at ~30 fps to avoid overloading a full card grid.
      if (!last || now - last >= 1000 / 30 - 2) {
        update(last ? Math.min(.06,(now-last)/1000) : 0);
        draw(c);
        last = now;
      }
      frame = requestAnimationFrame(tick);
    };
    const restart = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      if (visible && !document.hidden) {
        draw(c);
        if (!reduced.matches) frame = requestAnimationFrame(tick);
      }
    };
    const observer = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      restart();
    }) : undefined;
    observer?.observe(canvas);
    reduced.addEventListener?.("change", restart);
    document.addEventListener("visibilitychange", restart);
    restart();
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      reduced.removeEventListener?.("change", restart);
      document.removeEventListener("visibilitychange", restart);
    };
  }, [cardId]);

  return <canvas ref={ref} width={500} height={700} aria-hidden="true"
    className="duo-astral-effect pointer-events-none absolute inset-0 z-[9] size-full" />;
}
