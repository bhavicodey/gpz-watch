// What each satellite is for. This is NOT in the project spreadsheets: it was added from public
// programme information, matched by NORAD ID. Anything secret is worded as reported, not as fact.
// Satellites with no line of their own are communications satellites (DEFAULT).
const G = {
  'Weather watching': '17561 23051 24786 26352 29155 36411 41866 40267 41836 21140 22912 48808 55506 41752 58990',
  'Communications and weather watching': '13129 22027 22724 25666',
  'Ocean and air quality monitoring': '45246',
  'Earth imaging': '41194 46610',
  'Navigation signals': '27813 42917',
  'Communications, and navigation aid for aircraft': '38779',
  'TV distribution, and GPS corrections for aircraft': '28884',
  'Relaying data for other spacecraft': '13969 19883 44076',
  'Relaying data for other satellites by laser': '44475 47202',
  'US military communications': '34713 38070 39168 39222 40746 41879 42075 44071 17181 23132 20410',
  'British military communications': '4250 39034 20401',
  'German military communications': '35943 36582',
  'French military communications': '49333 57214',
  'French civil and military communications': '21813 21939',
  'Spanish military and government communications': '28945',
  'South Korean military communications': '45920',
  'NATO military communications': '21047 22921',
  'Indian Navy communications': '39234',
  'Indian Air Force communications': '43864',
  'Commercial and Japanese defence communications': '43271',
  'Internet access and government communications for Brazil': '42692',
  'Government communications': '39035 44800',
  'NASA technology experiments': '4068',
  'NASA test of advanced communications': '22796',
  'Experimental communications': '21055',
  'Technology experiments, including NASA’s laser communications test': '49817',
  'Missile warning (Defense Support Program)': '5851',
  'Phone and data links for ships and aircraft': '20918 21149 21814 21940',
  'Internet for ships, aircraft and remote sites': '40384 42698 44801',
  'Internet for aircraft, and communications': '42709 49332',
  'Internet access': '28786 37258 38551 40940 41794 42740 45027 55508 55686 59069 60327 56370 57045 62028 42747',
  'TV and internet; also carries NASA’s GOLD instrument': '43175',
  'TV and internet for aircraft in Europe': '42814',
  'TV, plus an amateur radio relay': '43700',
  'TV, and internet for ships': '40613',
  'TV and internet': '43562 43611 41945 44868',
  'Satellite radio': '37185 47240 48838',
  'TV broadcasting': '22653 23686 25462 27400 29055 37775 38778 39285 40364 60086 19688 21139 36131 40333 22930 23192 28935 36499 39008 41592 42070 35873 38342 37776 46112 23176 25237 27499 54048 37826 40664 20193 20762 25050 49125 44067 36830 52817 53960 53961 37816 41581 52903 32794',
  'TV distribution': '54026 54244 54741 54742 57493 32951 20873 21906 22205 23016 23741 23877 26056 22096 20945 28252',
  'Communications for Alaska': '21392',
  'Business communications': '15235 20872',
};
const DEFAULT = 'Communications (TV, phone or data links)';
const by = new Map(Object.entries(G).flatMap(([t, l]) => l.split(' ').map(i => [+i, t])));
// Secret or disputed missions, each with the source for the wording.
const GS = 'https://designation-systems.net/dusrm/app3/gssap.html';
const S = {
  20066: ['Missile warning (Defense Support Program)', 'https://space.skyrocket.de/doc_sdat/dsp-3.htm'],
  20203: ['US military communications (DSCS III)', 'https://space.jpl.nasa.gov/msl/QuickLooks/dscs3QL.html'],
  20355: ['Classified. Experts believe signals intelligence', 'https://www.nextspaceflight.com/launches/details/305/'],
  43339: ['US military communications relay (CBAS)'],
  51280: ['Watching other objects near GEO (GSSAP)', GS], 51281: ['Watching other objects near GEO (GSSAP)', GS],
  41121: ['Russian military data relay', 'https://planet4589.org/space/active/ru/rulist/index.html'],
  42907: ['Russian military communications', 'https://planet4589.org/space/active/ru/rulist/index.html'],
  55841: ['Officially a relay test. Analysts believe it listens to other satellites', 'https://thespacereview.com/article/4696/1'],
  40892: ['Officially a communications test. Observers suspect signals intelligence', 'https://space.skyrocket.de/doc_sdat/tjs-4.htm'],
  44637: ['Officially a communications test. Observers suspect signals intelligence', 'https://space.skyrocket.de/doc_sdat/tjs-4.htm'],
  50574: ['Officially a communications test. Observers suspect signals intelligence', 'https://space.skyrocket.de/doc_sdat/tjs-4.htm'],
  49115: ['Officially a communications test. True purpose not published', 'https://en.wikipedia.org/wiki/Tongxin_Jishu_Shiyan'],
  41021: ['Officially communications. Widely reported as military', 'https://spaceflight101.com/?p=3654'], 43920: ['Officially communications. Widely reported as military'],
  49505: ['Officially communications. Widely reported as military'], 53813: ['Officially communications. Widely reported as military'],
  62006: ['Communications. Few details were made public', 'https://www.nextspaceflight.com/launches/details/7678/'],
};
const KNOWN = new Set();
export const setKnown = ids => ids.forEach(i => KNOWN.add(i));
// `known`: only the project's own satellites get the default; a satellite from a loaded file does not.
export function purposeOf(id) {
  const s = S[id], t = s?.[0] || by.get(id) || (KNOWN.has(id) ? DEFAULT : null);
  return t && { text: t, link: s?.[1] || `https://www.n2yo.com/satellite/?s=${id}` };
}
export const listed = [...by.keys(), ...Object.keys(S).map(Number)];
