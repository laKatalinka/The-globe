// Geographic coordinates in degrees. Unit vector axes point east, north, and to Greenwich.
const rad=Math.PI/180
function vector(lat,lon){
 const a=lat*rad,b=lon*rad
 return [Math.cos(a)*Math.sin(b),Math.sin(a),Math.cos(a)*Math.cos(b)]
}
function sunAt(ms){
 const n=ms/86400000-10957.5
 const g=(357.528+.9856003*n)*rad
 const e=(23.439-.0000004*n)*rad
 const l=(280.46+.9856474*n+1.915*Math.sin(g)+.020*Math.sin(2*g))*rad
 const ra=Math.atan2(Math.cos(e)*Math.sin(l),Math.cos(l))
 const dec=Math.asin(Math.sin(e)*Math.sin(l))
 const lon=ra/rad-280.46061837-360.98564736629*n
 return vector(dec/rad,lon)
}
function project(city,lat,lon){
 const a=city[1]*rad,b=(city[2]-lon)*rad,t=lat*rad
 const k=Math.cos(a)*Math.cos(b)
 return [Math.cos(a)*Math.sin(b),Math.sin(t)*k-Math.cos(t)*Math.sin(a),Math.cos(t)*k+Math.sin(t)*Math.sin(a)]
}
const textures=Promise.all(window.earthMaps.map(src=>{
 const img=new Image()
 img.src=src
 return img.decode().then(()=>img)
}))
const frag=`
precision highp float;
varying vec2 xy;
uniform sampler2D land,lights,cloud;
uniform vec3 sun;
uniform vec2 view;
uniform float glass;
void main(){
 float z=sqrt(max(0.,1.-dot(xy,xy)));
 vec3 n=vec3(xy,z);
 vec2 s=sin(view), c=cos(view);
 float k=n.z*c.x-n.y*s.x;
 vec3 v=vec3(n.x*c.y+k*s.y, n.y*c.x+n.z*s.x, k*c.y-n.x*s.y);
 vec2 uv=vec2(0.5+atan(v.x,v.z)/6.2831853,0.5-asin(clamp(v.y,-1.,1.))/3.14159265);
 vec3 earth=texture2D(land,uv).rgb;
 float fog=texture2D(cloud,uv).r;
 vec3 light=texture2D(lights,uv).rgb;
 float a=dot(v,sun);
 float day=smoothstep(-.115,.125,a);
 float dawn=exp(-abs(a+.015)*11.);
 float ocean=smoothstep(.0,.18,earth.b-earth.r);
 vec3 blue=vec3(.04,.32,.73);
 vec3 landColor=earth*vec3(1.24,1.20,1.13)+ocean*vec3(.01,.058,.11);
 landColor*=mix(vec3(1.),vec3(.43,.62,.78),ocean);
 landColor=mix(landColor,vec3(.95,.96,1.),fog*.31);
 landColor*=.87+.29*sqrt(max(a,0.));
 // Lift the daylit midtones in close-up, then return to the room's softer light.
 vec3 daylight=pow(max(landColor,vec3(0.)),vec3(.84))*1.06;
 landColor=mix(daylight,landColor*.88,glass);
 landColor=landColor/(1.+max(landColor-.78,vec3(0.))*.72);
 landColor+=blue*pow(1.-z,2.)*.58;
 float glow=max(0.,light.r-.12*light.b-.042);
 vec3 night=vec3(.005,.012,.023)+earth*vec3(.087,.108,.145)+fog*vec3(.022,.039,.058);
 night+=vec3(2.65,1.52,.45)*pow(glow,1.05)+vec3(.64,.78,.86)*pow(glow,3.);
 vec3 col=mix(night,landColor,day);
 col+=vec3(.57,.244,.045)*dawn*(.58+fog);
 col+=vec3(.045,.235,.60)*exp(-abs(a+.115)*17.)*(.45+fog);
 float rim=1.-z;
 float edge=smoothstep(-.85,.85,n.x*.4+n.y);
 col+=vec3(.015,.18,.70)*pow(rim,4.)*(.24+edge);
 col+=vec3(.13,.52,1.)*pow(rim,10.)*(.4+edge*1.6);
 col+=vec3(.7,.88,1.)*pow(rim,27.)*edge;
 float pane=smoothstep(.965,.99,dot(n,normalize(vec3(-.82,.55,.34))));
 float slat=abs(fract((xy.x+.59*xy.y)*7.)-.5);
 col+=vec3(.91,.93,1.)*pane*(.12+.22*glass)*smoothstep(.017,.06,slat);
 col+=vec3(1.,.59,.24)*pow(max(0.,dot(n,normalize(vec3(-.913,.401,.076)))),190.)*(.34+glass*.64);
 // Smoked edge, reflected bronze collar and occlusion at the foot.
 float foot=smoothstep(.55,1.,-n.y);
 col*=1.-.25*rim-glass*(.47*foot+.065);
 float bronze=exp(-abs(n.y+.93)*40.)*smoothstep(.54,.98,-n.y);
 col+=vec3(1.,.52,.16)*glass*(bronze*.31+.14*foot)*(.62-.24*n.x);
 col*=1.-glass*.74*smoothstep(.945,1.,-n.y);
 col+=vec3(.56,.68,.94)*smoothstep(.992,.999,dot(n,normalize(vec3(-.635,.70,.31))))*.28;
 gl_FragColor=vec4(col,1.);
}`
function webgl(canvas,gl,maps){
 const program=gl.createProgram()
 function compile(type,src){
  const shader=gl.createShader(type)
  gl.shaderSource(shader,src)
  gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader))
  gl.attachShader(program,shader)
 }
 compile(gl.VERTEX_SHADER,'attribute vec2 pos; varying vec2 xy; void main(){xy=pos;gl_Position=vec4(pos,0.,1.);}')
 compile(gl.FRAGMENT_SHADER,frag)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
 const idx=gl.getAttribLocation(program,'pos')
 gl.enableVertexAttribArray(idx)
 gl.vertexAttribPointer(idx,2,gl.FLOAT,false,0,0)
 const u=name=>gl.getUniformLocation(program,name)
 maps.forEach((img,i)=>{
  gl.activeTexture(gl.TEXTURE0+i)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img)
  gl.uniform1i(u(['land','lights','cloud'][i]),i)
 })
 const view=u('view'),sun=u('sun'),shine=u('glass')
 return (lat,lon,light,glass)=>{
  gl.viewport(0,0,canvas.width,canvas.height)
  gl.uniform2f(view,lat*rad,lon*rad)
  gl.uniform3fv(sun,light)
  gl.uniform1f(shine,glass)
  gl.drawArrays(gl.TRIANGLES,0,3)
 }
}
// Software path for browsers with WebGL disabled.
let pixels
function software(canvas,maps){
 pixels??=maps.map(img=>{
  const sheet=document.createElement('canvas')
  sheet.width=2048
  sheet.height=1024
  const ctx=sheet.getContext('2d')
  ctx.drawImage(img,0,0,2048,1024)
  return ctx.getImageData(0,0,2048,1024).data
 })
 const [day,night,fog]=pixels,ctx=canvas.getContext('2d')
 return (lat,lon,sun,glass,moving)=>{
  const size=moving?360:Math.min(1050,Math.ceil(canvas.clientWidth*1.45))
  canvas.width=canvas.height=size
  const frame=ctx.createImageData(size,size),buf=frame.data
  const sa=Math.sin(lat*rad),ca=Math.cos(lat*rad),sb=Math.sin(lon*rad),cb=Math.cos(lon*rad)
  for(let j=0;j<size;j++){
   const y=1-(j+.5)*2/size
   for(let i=0;i<size;i++){
    const x=(i+.5)*2/size-1,z=Math.sqrt(1-x*x-y*y)
    if(!(z>=0))continue
    const k=z*ca-y*sa,X=x*cb+k*sb,Y=y*ca+z*sa,Z=k*cb-x*sb
    const p=(Math.min(1023,512-Math.asin(Y)*1024/Math.PI|0)*2048+((1024+Math.atan2(X,Z)*1024/Math.PI)&2047))*4
    const a=X*sun[0]+Y*sun[1]+Z*sun[2],f=Math.min(1,Math.max(0,(a+.115)/.24)),b=f*f*(3-2*f)
    const r=(1-z)**5*330,h=Math.exp(-Math.abs(a)*12)*100,l=Math.max(0,night[p]-12-.13*night[p+2])
    const t=(j*size+i)*4,c=fog[p]*.35
    buf[t]=(day[p]*1.19+c)*b+(6+2*l)*(1-b)+h+r*.2
    buf[t+1]=(day[p+1]*1.16+c)*b+(10+1.28*l)*(1-b)+h*.49+r*.6
    buf[t+2]=(day[p+2]*1.14+c+16)*b+(17+.53*l)*(1-b)+h*.25+r
    const shade=1-.17*(1-z)-glass*(.055+.56*Math.max(0,(-y-.5)*2))
    buf[t]*=shade*.9
    buf[t+1]*=shade*.9
    buf[t+2]*=shade*.87
    const lift=b*(1-glass)
    for(let ch=t;ch<t+3;ch++)buf[ch]+=lift*(.29*buf[ch]+10)*(1-buf[ch]/255)
    buf[t+3]=255
   }
  }
  ctx.putImageData(frame,0,0)
 }
}
async function renderer(box){
 const maps=await textures
 let canvas=box.querySelector('canvas')
 try{
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:true})
  if(!gl||gl.getParameter(gl.MAX_TEXTURE_SIZE)<4096)throw Error('software')
  const paint=webgl(canvas,gl,maps)
  return (lat,lon,light,glass,moving)=>{
   const size=Math.min(moving?960:2200,Math.ceil(canvas.clientWidth*Math.min(2,devicePixelRatio)))
   if(canvas.width!==size)canvas.width=canvas.height=size
   paint(lat,lon,light,glass)
  }
 }catch(e){
  const replacement=document.createElement('canvas')
  canvas.replaceWith(replacement)
  return software(replacement,maps)
 }
}
