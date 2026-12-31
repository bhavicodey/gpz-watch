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
// Satellites in the final 362. Public programme information, not from the spreadsheet.
const G2 = {
  'Military communications (Russia)': '25642 22557 22836 26394 26477 28194 32373 34264 36358 37806',
  'Missile warning (Russia)': '27775 26892 33108 38101',
  'Missile warning (US)': '18583 20929 32287 21805 24737 23435',
  'US military communications': '21873 16116 16117 13637 22719 22915 23628 26052 5587 25501 23696 23967 25258',
  'NATO military communications': '15391',
  'British military communications': '25134 25639',
  'Italian military communications': '26694',
  'Weather satellite': '26382 24834 28451 29640 33463 38049 23581 26871 10953 37344 27525',
  'Weather and air traffic control': '28622 28937',
  'Weather and communications': '27714',
  'Navigation (Beidou)': '30323 34779 26599',
  'Relay for crewed spacecraft': '32779 37737 38730',
  'Data relay for NASA spacecraft': '27566',
  'Data relay between spacecraft': '27516',
  'Data relay and mobile communications tests': '26863',
  'Satellite radio for cars': '26724 26761 29520 28626',
  'Satellite radio for Africa': '25515',
  'Satellite phone service': '26578 26089',
  'Phone links for ships and vehicles': '9478 24819 23846 23553 27461',
  'Mobile communications tests': '29656',
  'High-speed internet tests': '32500',
  'NASA communications and weather experiments': '3029',
  'Laser communications test': '26770',
  'Education broadcasts': '28417',
  'Internet access': '32018 28903 27948',
  'TV broadcasting': '24748 25937 26985 24313 25913 25331 25004 27501 23754 26402 27852 27378 27854 23598 25740 25312 24769 26720 27830 32019 23331 23842 25071 25785 26494 26853 25492 24808 25311 26470 23537 33453 23717 26736 25546 24665 33750 33460 25495',
};
const DEFAULT = 'Communications (TV, phone or data links)';
const by = new Map([...Object.entries(G), ...Object.entries(G2)].flatMap(([t, l]) => l.split(' ').map(i => [+i, t])));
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
  15543: ['Classified. Widely reported as signals intelligence'], 23223: ['Classified. Widely reported as signals intelligence'], 23855: ['Classified. Widely reported as signals intelligence'],
  20963: ['Classified US military satellite'], 37377: ['Classified. Widely reported as a data relay'],
  40258: ['Officially a data relay. Widely reported to inspect other satellites'],
  28082: ['Officially communications. Widely reported as military'], 29398: ['Officially communications. Widely reported as military'], 37234: ['Officially communications. Widely reported as military'], 37804: ['Officially communications. Widely reported as military'], 41103: ['Officially communications. Widely reported as military'],
};
const KNOWN = new Set();
export const setKnown = ids => ids.forEach(i => KNOWN.add(i));
// `known`: only the project's own satellites get the default; a satellite from a loaded file does not.
export function purposeOf(id) {
  const s = S[id], t = s?.[0] || by.get(id) || (KNOWN.has(id) ? DEFAULT : null);
  return t && { text: t, link: s?.[1] || `https://www.n2yo.com/satellite/?s=${id}` };
}
export const listed = [...by.keys(), ...Object.keys(S).map(Number)];
