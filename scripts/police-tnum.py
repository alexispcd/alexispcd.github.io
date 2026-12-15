# Retire la ponctuation (: , . ;) de la fonction tnum de Schibsted Grotesk : les
# chiffres restent à chasse fixe, la ponctuation garde sa largeur normale.
import sys
from fontTools.ttLib import TTFont
src, dst = sys.argv[1], sys.argv[2]
f = TTFont(src)
gs = f['GSUB'].table
PONCT = {'colon', 'comma', 'period', 'semicolon'}
idx = set()
for fr in gs.FeatureList.FeatureRecord:
    if fr.FeatureTag == 'tnum':
        idx.update(fr.Feature.LookupListIndex)
for fr in gs.FeatureList.FeatureRecord:
    if fr.FeatureTag != 'tnum' and idx & set(fr.Feature.LookupListIndex):
        print('lookup partagé avec', fr.FeatureTag)
n = 0
for li in idx:
    for st in gs.LookupList.Lookup[li].SubTable:
        m = getattr(st, 'mapping', None)
        if m:
            for g in PONCT & set(m):
                del m[g]; n += 1
print('retirés', n)
f.flavor = 'woff2'
f.save(dst)
