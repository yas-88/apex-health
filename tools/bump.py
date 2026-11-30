#!/usr/bin/env python3
"""Bump the app version in all three places at once: sw.js VERSION, index.html APP_VER, version.json.
Run before every deploy. The page reloads itself onto the new version when it sees version.json change."""
import re,json,os
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sw=open(os.path.join(root,'sw.js')).read()
n=int(re.search(r"var VERSION = 'tareeq-v(\d+)';",sw).group(1))+1;v='tareeq-v%d'%n
open(os.path.join(root,'sw.js'),'w').write(re.sub(r"var VERSION = 'tareeq-v\d+';","var VERSION = '%s';"%v,sw))
p=os.path.join(root,'index.html');h=open(p,encoding='utf-8').read()
h2,c=re.subn(r"var APP_VER='tareeq-v\d+';","var APP_VER='%s';"%v,h);assert c==1,'APP_VER not found'
open(p,'w',encoding='utf-8').write(h2)
open(os.path.join(root,'version.json'),'w').write(json.dumps({'v':v})+'\n')
print(v)
