// Classements, arbres de coupe, forme du PSG et actus (public/data/stats.json, mis à jour chaque matin).
import { useEffect, useState, type ReactNode } from 'react'
import { Empty } from '../components'

type Row = { pos: number; name: string; team?: string; bike?: string; pts: number; wins?: number }
type TableRow = { pos: number; team: string; abbr?: string; logo?: string; j: number; g: number; n: number; p: number; diff: number; pts: number; note?: string }
type Tie = { a: string; b: string; sa: number | null; sb: number | null; winner: string | null; date: string; legs: number; pens?: string }
type Round = { name: string; ties: Tie[] }
type Game = { date: string; comp: string; opp: string; home: boolean; gf: number; ga: number; r: 'V' | 'N' | 'D' }
interface Stats {
  updatedAt?: string
  f1?: { season: string; drivers: Row[]; teams: Row[] }
  motogp?: { season: number; riders: Row[]; teams: Row[]; constructors: Row[] }
  foot?: {
    ligue1?: TableRow[]; ldc?: TableRow[]; ldcTree?: Round[]; cdf?: Round[]
    psg?: { form: Game[]; stats: { joues: number; v: number; n: number; d: number; bp: number; bc: number; cleanSheets: number } }
    buteurs?: { name: string; team?: string; v: number }[]
  }
  news?: { title: string; link: string; source: string; date: string }[]
}

let cache: Promise<Stats> | null = null
function useStats() {
  const [s, setS] = useState<Stats | null>(null)
  useEffect(() => {
    cache ??= fetch(`${import.meta.env.BASE_URL}data/stats.json`).then((r) => r.json()).catch(() => ({}))
    cache.then(setS)
  }, [])
  return s
}

function Chips<T extends string>({ value, set, options }: { value: T; set: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="chips">
      {options.map(([k, l]) => <button key={k} className={k === value ? 'on' : ''} onClick={() => set(k)}>{l}</button>)}
    </div>
  )
}

function Ranking({ rows, sub }: { rows?: Row[]; sub?: (r: Row) => ReactNode }) {
  if (!rows?.length) return <Empty>Classement indisponible pour l'instant.</Empty>
  return (
    <ol className="rank">
      {rows.map((r) => (
        <li key={`${r.pos}${r.name}`}>
          <span className="rank-pos">{r.pos}</span>
          <span className="grow">{r.name}{sub && <small className="muted"> {sub(r)}</small>}</span>
          <strong>{r.pts} pts</strong>
        </li>
      ))}
    </ol>
  )
}

const isPsg = (t?: string) => !!t && /paris saint|^psg$/i.test(t)

function Table({ rows }: { rows?: TableRow[] }) {
  if (!rows?.length) return <Empty>Classement indisponible pour l'instant.</Empty>
  let lastNote: string | undefined
  return (
    <table className="standings">
      <thead><tr><th>#</th><th className="l">Équipe</th><th>J</th><th>G</th><th>N</th><th>P</th><th>Diff</th><th>Pts</th></tr></thead>
      <tbody>
        {rows.map((r) => {
          const sep = r.note !== lastNote && lastNote !== undefined
          lastNote = r.note
          return (
            <tr key={r.team} className={`${isPsg(r.team) ? 'me' : ''}${sep ? ' sep' : ''}`} title={r.note}>
              <td>{r.pos}</td>
              <td className="l">{r.logo && <img src={r.logo} alt="" />}{r.team}</td>
              <td>{r.j}</td><td>{r.g}</td><td>{r.n}</td><td>{r.p}</td><td>{r.diff > 0 ? `+${r.diff}` : r.diff}</td><td><strong>{r.pts}</strong></td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function Tree({ rounds, empty }: { rounds?: Round[]; empty: string }) {
  if (!rounds?.length) return <Empty>{empty}</Empty>
  return (
    <div className="tree">
      {[...rounds].reverse().map((r) => (
        <section key={r.name}>
          <h3>{r.name}</h3>
          {r.ties.map((t) => {
            const psg = isPsg(t.a) || isPsg(t.b)
            const side = (n: string, sc: number | null) => (
              <div className={`${t.winner === n ? 'win' : t.winner ? 'out' : ''}`}><span>{n}</span><strong>{sc ?? ''}</strong></div>
            )
            return (
              <div key={`${t.a}${t.b}`} className={`tie${psg ? ' me' : ''}`}>
                {side(t.a, t.sa)}
                {side(t.b, t.sb)}
                <small className="muted">
                  {t.sa === null ? new Date(t.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : t.legs > 1 ? 'score cumulé' : ''}
                  {t.pens ? ` · t.a.b. ${t.pens}` : ''}
                </small>
              </div>
            )
          })}
        </section>
      ))}
    </div>
  )
}

const ago = (iso: string) => {
  const h = Math.round((Date.now() - new Date(iso).getTime()) / 3600e3)
  return h < 1 ? "à l'instant" : h < 24 ? `il y a ${h} h` : `il y a ${Math.round(h / 24)} j`
}

function Updated({ s }: { s: Stats }) {
  return s.updatedAt ? <p className="muted">Mis à jour le {new Date(s.updatedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} à {new Date(s.updatedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</p> : null
}

export function MotoStats() {
  const s = useStats()
  const [v, setV] = useState<'f1p' | 'f1c' | 'mgp' | 'mgpt' | 'mgpc'>('f1p')
  if (!s) return <p className="muted">Chargement…</p>
  return (
    <>
      <Chips value={v} set={setV} options={[['f1p', 'F1 pilotes'], ['f1c', 'F1 constructeurs'], ['mgp', 'MotoGP pilotes'], ['mgpt', 'MotoGP équipes'], ['mgpc', 'MotoGP constructeurs']]} />
      {v.startsWith('f1') && s.f1 && <h2 className="day">Saison {s.f1.season}</h2>}
      {v.startsWith('mgp') && s.motogp && <h2 className="day">Saison {s.motogp.season}</h2>}
      {v === 'f1p' && <Ranking rows={s.f1?.drivers} sub={(r) => `· ${r.team}${r.wins ? ` · ${r.wins} victoire${r.wins > 1 ? 's' : ''}` : ''}`} />}
      {v === 'f1c' && <Ranking rows={s.f1?.teams} sub={(r) => (r.wins ? `· ${r.wins} victoire${r.wins > 1 ? 's' : ''}` : '')} />}
      {v === 'mgp' && <Ranking rows={s.motogp?.riders} sub={(r) => `· ${[r.team, r.bike].filter(Boolean).join(' · ')}${r.wins ? ` · ${r.wins} victoire${r.wins > 1 ? 's' : ''}` : ''}`} />}
      {v === 'mgpt' && <Ranking rows={s.motogp?.teams} />}
      {v === 'mgpc' && <Ranking rows={s.motogp?.constructors} />}
      <Updated s={s} />
    </>
  )
}

export function FootStats({ view }: { view: 'classements' | 'coupes' | 'psg' | 'actus' }) {
  const s = useStats()
  const [t, setT] = useState<'l1' | 'ldc'>('l1')
  const [c, setC] = useState<'ldc' | 'cdf'>('ldc')
  if (!s) return <p className="muted">Chargement…</p>
  const f = s.foot ?? {}
  if (view === 'classements') return (
    <>
      <Chips value={t} set={setT} options={[['l1', 'Ligue 1'], ['ldc', 'Ligue des champions']]} />
      <Table rows={t === 'l1' ? f.ligue1 : f.ldc} />
      {t === 'l1' && f.buteurs?.length ? (
        <section className="card">
          <h2>⚽ Buteurs de Ligue 1</h2>
          <ol className="rank">{f.buteurs.map((b, i) => <li key={b.name}><span className="rank-pos">{i + 1}</span><span className="grow">{b.name}{b.team && <small className="muted"> · {b.team}</small>}</span><strong>{b.v}</strong></li>)}</ol>
        </section>
      ) : null}
      <Updated s={s} />
    </>
  )
  if (view === 'coupes') return (
    <>
      <Chips value={c} set={setC} options={[['ldc', 'Ligue des champions'], ['cdf', 'Coupe de France']]} />
      {c === 'ldc'
        ? <Tree rounds={f.ldcTree} empty="La phase à élimination directe commence en février (barrages), l'arbre s'affichera alors." />
        : <Tree rounds={f.cdf} empty="Pas encore de tirage pour les 32es de finale." />}
      <Updated s={s} />
    </>
  )
  if (view === 'psg') {
    const st = f.psg?.stats
    return (
      <>
        <section className="card">
          <h2>📈 Forme (5 derniers matchs)</h2>
          <div className="form-dots">{[...(f.psg?.form ?? [])].reverse().map((g, i) => <span key={i} className={`fd fd-${g.r}`}>{g.r}</span>)}</div>
          <ul className="tasks">
            {(f.psg?.form ?? []).map((g) => (
              <li key={g.date}>
                <span className={`fd fd-${g.r}`}>{g.r}</span>
                <span className="grow">{g.home ? 'PSG – ' + g.opp : g.opp + ' – PSG'}<small className="muted"> · {new Date(g.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}{g.comp ? ` · ${g.comp}` : ''}</small></span>
                <strong>{g.home ? `${g.gf}–${g.ga}` : `${g.ga}–${g.gf}`}</strong>
              </li>
            ))}
          </ul>
        </section>
        {st && (
          <section className="card">
            <h2>📊 Saison (toutes compétitions)</h2>
            <div className="stat-grid">
              <div><strong>{st.joues}</strong><small>matchs</small></div>
              <div><strong>{st.v}</strong><small>victoires</small></div>
              <div><strong>{st.n}</strong><small>nuls</small></div>
              <div><strong>{st.d}</strong><small>défaites</small></div>
              <div><strong>{st.bp}</strong><small>buts marqués</small></div>
              <div><strong>{st.bc}</strong><small>buts encaissés</small></div>
              <div><strong>{st.joues ? (st.bp / st.joues).toFixed(1) : '–'}</strong><small>buts / match</small></div>
              <div><strong>{st.cleanSheets}</strong><small>clean sheets</small></div>
              <div><strong>{st.joues ? Math.round((st.v / st.joues) * 100) : 0} %</strong><small>de victoires</small></div>
            </div>
          </section>
        )}
        <Updated s={s} />
      </>
    )
  }
  return s.news?.length ? (
    <>
      <ul className="list news">
        {s.news.map((n) => (
          <li key={n.link} className="card">
            <a href={n.link} target="_blank" rel="noreferrer">{n.title}</a>
            <small className="muted">{n.source} · {ago(n.date)}</small>
          </li>
        ))}
      </ul>
      <Updated s={s} />
    </>
  ) : <Empty>Pas d'actus pour l'instant.</Empty>
}
