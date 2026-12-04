const PRESETS=Object.freeze({
  editorial:{background:'#f3f0e8',surface:'#e1ddd2',ink:'#202321',accent:'#b54e37',muted:'#72756f'},
  geometric:{background:'#10151d',surface:'#202a37',ink:'#f4f2ec',accent:'#84d7cf',muted:'#9ca8b3'},
  lowPoly:{background:'#18242b',surface:'#31515a',ink:'#f5f0dc',accent:'#e0a655',muted:'#b9c5ba'},
});
const roles=['hero','detail','label','caption'];
const color=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/iu.test(value);

export function createStyleBible({preset='editorial',theme,colors={},typeScale={hero:1,label:.28,caption:.22},grid={columns:12,gutter:.02,margin:.06}}={}){
  if(!Object.hasOwn(PRESETS,preset))throw new RangeError('Unknown art direction preset');
  if(theme!==undefined&&!['dark','light'].includes(theme))throw new RangeError('Art direction theme must be dark or light');
  const resolvedTheme=theme??(preset==='editorial'?'light':'dark');
  const base={...PRESETS[preset]};
  if(resolvedTheme==='dark'&&preset==='editorial')Object.assign(base,{background:'#171a1c',surface:'#272c2d',ink:'#f3f0e8',muted:'#a9aaa3'});
  if(resolvedTheme==='light'&&preset!=='editorial')Object.assign(base,{background:'#f3f0e8',surface:'#e1ddd2',ink:'#202321',muted:'#72756f'});
  if(!colors||typeof colors!=='object'||Array.isArray(colors)||Object.keys(colors).some(key=>!['background','surface','ink','accent','muted'].includes(key))||Object.values(colors).some(value=>!color(value)))throw new TypeError('Art direction colors must use semantic #RRGGBB tokens');
  const palette={...base,...colors};
  if(!typeScale||typeof typeScale!=='object'||Array.isArray(typeScale)||Object.keys(typeScale).some(key=>!['hero','detail','label','caption'].includes(key))||Object.values(typeScale).some(value=>!Number.isFinite(value)||value<.12||value>1.5))throw new RangeError('Invalid art direction type scale');
  const scale={hero:1,detail:.48,label:.28,caption:.22,...typeScale};
  if(!grid||typeof grid!=='object'||Array.isArray(grid)||Object.keys(grid).some(key=>!['columns','gutter','margin'].includes(key))||!Number.isSafeInteger(grid.columns)||grid.columns<2||grid.columns>24||!Number.isFinite(grid.gutter)||grid.gutter<.005||grid.gutter>.08||!Number.isFinite(grid.margin)||grid.margin<.04||grid.margin>.16)throw new RangeError('Invalid art direction grid');
  return Object.freeze({version:1,preset,theme:resolvedTheme,colors:Object.freeze(palette),typeScale:Object.freeze(scale),grid:Object.freeze({...grid})});
}

export function layoutZones(width,height,{margin=.06,gutter=.035,heroShare=.58,captionHeight=.12}={}){
  if(![width,height,margin,gutter,heroShare,captionHeight].every(Number.isFinite)||width<16||height<16||margin<.04||margin>.16||gutter<.01||gutter>.1||heroShare<.35||heroShare>.75||captionHeight<.08||captionHeight>.2||2*margin+2*gutter+captionHeight>=1)throw new RangeError('Invalid layout zone dimensions');
  const x=margin,w=1-2*margin,usable=1-2*margin-2*gutter-captionHeight,heroH=usable*heroShare,detailH=usable-heroH;
  const zones={hero:{x,y:margin,width:w,height:heroH},detail:{x,y:margin+heroH+gutter,width:w,height:detailH},label:{x,y:margin,width:w,height:Math.min(.12,heroH*.22)},caption:{x,y:1-margin-captionHeight,width:w,height:captionHeight}};
  for(const [id,zone] of Object.entries(zones))if(zone.x<0||zone.y<0||zone.x+zone.width>1||zone.y+zone.height>1)throw new RangeError(`Layout zone ${id} exceeds canvas bounds`);
  return Object.freeze(Object.fromEntries(Object.entries(zones).map(([id,zone])=>[id,Object.freeze(zone)])));
}

export function zonesOverlap(a,b,{allowTouch=true}={}){
  if(!a||!b||![a.x,a.y,a.width,a.height,b.x,b.y,b.width,b.height].every(Number.isFinite))throw new TypeError('Zones require finite x, y, width and height');
  const gap=allowTouch?0:Number.EPSILON;
  return a.x+ a.width>b.x+gap&&b.x+b.width>a.x+gap&&a.y+a.height>b.y+gap&&b.y+b.height>a.y+gap;
}

export function zoneForRole(styleBible,role){
  if(!styleBible||styleBible.version!==1||!roles.includes(role))throw new TypeError('Unknown art direction role');
  return Object.freeze({color:role==='caption'?styleBible.colors.ink:role==='label'?styleBible.colors.accent:styleBible.colors.ink,size:styleBible.typeScale[role]??styleBible.typeScale.detail,zone:role});
}
