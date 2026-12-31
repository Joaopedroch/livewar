import {dayOf,warYears,type War} from '../../shared/days'
import {Dialog} from '../components/Dialog'
import {External} from '../components/Shared'

export function Sources({wars,onClose}:{wars:War[];onClose:()=>void}){
  const early=wars.filter(w=>[...w.sure,...w.maybe].some(([from])=>from<dayOf(Date.UTC(1946,0,1)))).length
  return <Dialog title="What counts as a day of war" className="days-sources" onClose={onClose}>
    <section>
      <p>A war is here once it reached 1,000 battle deaths in a year. It counts from its first day to its last, with or without fighting on a given day. After 1945 only calendar years that reached the bar count, so many wars start or stop on 1 January. The years beside a war are the ones on record here, not always all of its years.</p>
      <p>A blue day has no war in these records. It is not a day of peace. Smaller wars are left out, such as the Falklands War. After 1945 so are wars between groups without a government on either side, and the killing of civilians, which UCDP counts separately.</p>
      <p>The wall shows one war per day. A war keeps it until it ends. Then the one with the most days ahead takes over. The world wars keep all their days. Colors only tell neighbors apart.</p>
      <p>When a source gives only a month or a year, the days in doubt are uncertain and look faded. The zero holds without them.</p>
    </section>
    <section>
      <h3>1914 to 1945</h3>
      <p>LiveWar selected {early} wars and dated each one from public sources. All of them are among the 103 that the <External url="https://correlatesofwar.org/data-sets/cow-war/">Correlates of War</External> project lists for these years, with a bar of 1,000 battle deaths in twelve months. Its <External url="https://correlatesofwar.org/data-sets/">terms</External> ask for written permission before anyone redistributes its data, so none of its day dates are used here. By year, that list has no war in 1935 that is missing from this page.</p>
    </section>
    <section>
      <h3>1946 to 2025</h3>
      <p>Adapted from the <External url="https://ucdp.uu.se/downloads/">UCDP/PRIO Armed Conflict Dataset 26.1</External> under <External url="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</External>. <External url="https://doi.org/10.1093/jopres/xjag046">Davies, Pettersson &amp; Öberg (2026)</External>, <External url="https://doi.org/10.1177/0022343302039005007">Gleditsch et al. (2002)</External>.</p>
      <p>UCDP gives a place and two sides, not a name. LiveWar named these wars, wrote the sides in short and joined the periods of the same one. A war with a LiveWar page starts on that page’s date when both start in the same year.</p>
      <p>The first certain day in UCDP is 20 November 1946. Before it, the certain days of 1946 come from the Ukrainian and Lithuanian wars, whose sources give only years.</p>
      <p><External url="https://github.com/Tokens4Humanity/livewar/blob/main/docs/DATA.md#wall-of-days">Rules and limits in full</External></p>
    </section>
    <details className="method"><summary>All {wars.length} wars, their years on record and coded names</summary>
      {wars.map(w=><div key={w.id} className="source-row">
        <div>{w.name}<small>{warYears(w)}</small>{w.coded&&<small>UCDP: {w.coded}</small>}</div>
        <span className="days-links">{w.sources.map(([label,url])=><External key={label} url={url}>{label}</External>)}</span>
      </div>)}
    </details>
  </Dialog>
}
