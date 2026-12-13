// Host services for the compiled game. Returning undefined leaves the method
// unimplemented and the native JNI dispatcher reports an explicit trap.
let audioManager=0n,focusOwner=0n,focusField=0n;
let assetDelivery=0n;
let windowFlags=0,systemUi=0,accessibility=0n,surfaceView=0n;
let activityIndicator=0,contentResolver=0n;
const surfaceViewId=0x7f080001;
const services={};let defaultRoute=0n,displayMode=0n,modeDisplay=0n;
const viewCalls=new Set();
const browserLocale=new Intl.Locale(navigator.language || 'en-US');
const characterMaps=new Map();
// Android key codes for the virtual keyboard. Navigation keys produce no
// printable character; Unity still receives their original key codes.
const keyCharacter=(key,meta=0)=>{
  const shift=(meta&0xc1)!==0,upper=shift!==((meta&0x100000)!==0);
  if(key>=29&&key<=54)return (upper?65:97)+key-29;
  if(key>=7&&key<=16)return shift?')!@#$%^&*('.charCodeAt(key-7):48+key-7;
  if(key>=144&&key<=153)return 48+key-144;
  if(key===61)return 9;if(key===62)return 32;if(key===66||key===160)return 10;
  const punctuation={55:[',','<'],56:['.','>'],68:['`','~'],69:['-','_'],70:['=','+'],71:['[','{'],72:[']','}'],73:['\\','|'],74:[';',':'],75:["'",'"'],76:['/','?']};
  return punctuation[key]?.[shift?1:0].charCodeAt(0)||0;
};
const keyLabel=key=>key>=29&&key<=54?65+key-29:keyCharacter(key);
const inputDevices={1:{sources:0x1002,name:'Browser touchscreen'},2:{sources:0x2002,name:'Browser mouse'},3:{sources:0x101,name:'Browser keyboard'}};
const inputDeviceObjects={};let noMotionRanges=0n;
const inputDevice=id=>{
  if(!inputDevices[id])return 0n;
  if(!inputDeviceObjects[id]) {
    const device=api.newObject('android/view/InputDevice');
    api.setField(device,api.defineField('android/view/InputDevice','arcId','I',false,0n),BigInt(id));
    inputDeviceObjects[id]=device;
  }
  return inputDeviceObjects[id];
};
const locale=api.newObject('java/util/Locale');
const localeList=api.newObject('android/os/LocaleList');
api.defineField('android/graphics/Bitmap$Config','ARGB_8888','Landroid/graphics/Bitmap$Config;',true,
  api.newObject('android/graphics/Bitmap$Config'));
api.defineField('android/content/pm/ActivityInfo','SCREEN_ORIENTATION_SENSOR','I',true,4n);
api.defineField('android/content/Context','POWER_SERVICE','Ljava/lang/String;',true,api.newString('power'));
api.defineField('android/media/AudioManager','STREAM_MUSIC','I',true,3n);
// Configuration of the existing 1280x720, density-1 virtual Android display.
for(const [name,value] of Object.entries({colorMode:5,keyboard:1,hardKeyboardHidden:2,
  keyboardHidden:2,mcc:0,mnc:0,navigation:1,navigationHidden:2,screenHeightDp:720,
  screenWidthDp:1280,smallestScreenWidthDp:720,screenLayout:100,touchscreen:3,uiMode:17}))
  api.defineField('android/content/res/Configuration',name,'I',false,BigInt(value));
api.defineField('android/content/res/Configuration','fontScale','F',false,0x3f800000n);
api.defineField('android/content/res/Configuration','locale','Ljava/util/Locale;',false,locale);
api.defineField('android/content/pm/ApplicationInfo','splitPublicSourceDirs','[Ljava/lang/String;',false,0n);
api.defineField('android/content/pm/ApplicationInfo','splitSourceDirs','[Ljava/lang/String;',false,0n);
return {
  invoke({type,name,signature,self,args}) {
    // InputEvent declares getters shared by MotionEvent and KeyEvent. Their
    // source must follow the actual receiver, even when JNI cached the method
    // against the base class.
    if(type==='android/view/InputEvent' && self) {
      const actual=api.text(api.call(api.jni(31,self),'getName','()Ljava/lang/String;'));
      if(actual==='android.view.KeyEvent')type='android/view/KeyEvent';
    }
    if(name==='loadLibrary' && signature==='(Ljava/lang/String;)Z' &&
       ['com/unity3d/player/UnityPlayer','com/unity3d/player/UnityPlayerForActivityOrService'].includes(type)) {
      // UnityPlayer.java catches UnsatisfiedLinkError and returns false. Only
      // these three libraries are loaded by the launcher. In particular, an
      // absent optional Burst library must select Unity's managed fallback.
      return {value:['main','unity','il2cpp'].includes(api.text(args[0]))?1n:0n};
    }
    if(type==='java/lang/reflect/Method' && name==='toString' && signature==='()Ljava/lang/String;') {
      const owner=api.call(self,'getDeclaringClass','()Ljava/lang/Class;');
      const className=c=>api.text(api.call(c,'getName','()Ljava/lang/String;'));
      const declaring=className(owner);
      const interfaces=new Set(['java.lang.Runnable','android.view.View$OnSystemUiVisibilityChangeListener',
        'android.view.View$OnLayoutChangeListener','android.media.AudioManager$OnAudioFocusChangeListener',
        'android.hardware.display.DisplayManager$DisplayListener','android.hardware.input.InputManager$InputDeviceListener',
        'android.os.Handler$Callback','android.view.Choreographer$FrameCallback']);
      if(interfaces.has(declaring)) {
        const typeName=c=>{let n=className(c),dimensions=0;while(n.startsWith('[')){dimensions++;n=n.slice(1);}
          if(dimensions)n=n.startsWith('L')?n.slice(1,-1):({Z:'boolean',B:'byte',C:'char',S:'short',I:'int',J:'long',F:'float',D:'double'})[n];
          return n+'[]'.repeat(dimensions);};
        const parameters=api.call(self,'getParameterTypes','()[Ljava/lang/Class;');
        const names=[];for(let i=0;i<Number(api.jni(171,parameters));i++)names.push(typeName(api.jni(173,parameters,BigInt(i))));
        const result=typeName(api.call(self,'getReturnType','()Ljava/lang/Class;'));
        const method=api.text(api.call(self,'getName','()Ljava/lang/String;'));
        return {value:api.newString(`public abstract ${result} ${declaring}.${method}(${names.join(',')})`)};
      }
    }
    // java.nio.IntBuffer, heap-backed: an int[] held in a field, with Java's
    // position/limit/capacity rules for the calls the engine makes.
    if(type==='java/nio/IntBuffer' || type==='java/nio/Buffer') {
      const field=(n,sig)=>api.defineField('java/nio/IntBuffer',n,sig,false,0n);
      const arr=()=>api.jni(95,self,field('arcArray','[I'));
      const getI=n=>api.int(api.jni(100,self,field(n,'I')));
      const setI=(n,v)=>api.setField(self,field(n,'I'),BigInt(v));
      if(name==='allocate' && signature==='(I)Ljava/nio/IntBuffer;') {
        const n=api.int(args[0]),buffer=api.newObject('java/nio/IntBuffer');
        api.setField(buffer,field('arcArray','[I'),api.jni(179,BigInt(n)));
        api.setField(buffer,field('arcLimit','I'),BigInt(n));api.setField(buffer,field('arcCapacity','I'),BigInt(n));
        return {value:buffer};
      }
      const capacity=()=>getI('arcCapacity');
      if(name==='capacity' && signature==='()I')return {value:BigInt(capacity())};
      if(name==='limit' && signature==='()I')return {value:BigInt(getI('arcLimit'))};
      if(name==='position' && signature==='()I')return {value:BigInt(getI('arcPosition'))};
      if(name==='remaining' && signature==='()I')return {value:BigInt(getI('arcLimit')-getI('arcPosition'))};
      if(name==='hasArray' && signature==='()Z')return {value:1n};
      if(name==='array' && signature==='()[I')return {value:arr()};
      if(name==='arrayOffset' && signature==='()I')return {value:0n};
      if(name==='rewind' || name==='clear' || name==='flip') {
        if(name==='flip')setI('arcLimit',getI('arcPosition'));
        if(name==='clear')setI('arcLimit',capacity());
        setI('arcPosition',0);return {value:self};
      }
      if(name==='position' && signature.startsWith('(I)')){setI('arcPosition',api.int(args[0]));return {value:self};}
      if(name==='limit' && signature.startsWith('(I)')){setI('arcLimit',api.int(args[0]));return {value:self};}
      // get/put through the backing int[]: GetIntArrayRegion 197, SetIntArrayRegion 205.
      const scratch=Module['_cotl_js_alloc'](4n);
      try {
        const read=i=>{api.jni(197,arr(),BigInt(i),1n,scratch);return HEAP32[Number(scratch)/4];};
        const write=(i,v)=>{HEAP32[Number(scratch)/4]=v;api.jni(205,arr(),BigInt(i),1n,scratch);};
        if(name==='get' && signature==='(I)I')return {value:BigInt(read(api.int(args[0])))};
        if(name==='get' && signature==='()I'){const p=getI('arcPosition');setI('arcPosition',p+1);return {value:BigInt(read(p))};}
        if(name==='put' && signature==='(II)Ljava/nio/IntBuffer;'){write(api.int(args[0]),api.int(args[1]));return {value:self};}
        if(name==='put' && signature==='(I)Ljava/nio/IntBuffer;'){const p=getI('arcPosition');write(p,api.int(args[0]));setI('arcPosition',p+1);return {value:self};}
      } finally {Module['_cotl_js_free'](scratch);}
    }
    if(type==='android/view/KeyCharacterMap') {
      if(name==='load' && signature==='(I)Landroid/view/KeyCharacterMap;') {
        const device=api.int(args[0]);
        if(!characterMaps.has(device))characterMaps.set(device,api.newObject('android/view/KeyCharacterMap'));
        return {value:characterMaps.get(device)};
      }
      if(name==='get' && signature==='(II)I')return {value:BigInt(keyCharacter(api.int(args[0]),api.int(args[1])))};
      if(name==='getDisplayLabel' && signature==='(I)C')return {value:BigInt(keyLabel(api.int(args[0])))};
      if(name==='getNumber' && signature==='(I)C') {
        const key=api.int(args[0]);return {value:BigInt(key>=7&&key<=16?48+key-7:key>=144&&key<=153?48+key-144:0)};
      }
      if(name==='isPrintingKey' && signature==='(I)Z')return {value:keyCharacter(api.int(args[0]))>=32?1n:0n};
      if(name==='getKeyboardType' && signature==='()I')return {value:4n};
      if(name==='getModifierBehavior' && signature==='()I')return {value:0n};
      if(name==='getDeadChar' && signature==='(II)I') {
        if(api.int(args[1])===32 || api.int(args[0])===api.int(args[1]))return {value:args[0]};
        const marks={96:'\u0300',180:'\u0301',94:'\u0302',126:'\u0303',168:'\u0308'};
        const mark=marks[api.int(args[0])];if(!mark)return {value:0n};
        const original=String.fromCodePoint(api.int(args[1])),combined=(original+mark).normalize('NFC');
        return {value:combined.length===1?BigInt(combined.codePointAt(0)):0n};
      }
    }
    if(type==='android/view/KeyEvent') {
      const field=name=>api.defineField('android/view/KeyEvent',name,'I',false,0n);
      const code=()=>api.int(api.jni(100,self,field('arcCode')));
      // Host-stamped events (ARC_ANDROID_KEYBOARD) come from the browser's
      // hardware keyboard device; others from the virtual keyboard (-1).
      const stamp=()=>BigInt.asIntN(64,BigInt(api.jni(101,self,api.defineField('android/view/KeyEvent','arcTime','J',false,0n))));
      const ints={getAction:()=>api.int(api.jni(100,self,field('arcAction'))),getKeyCode:code,
        getSource:()=>0x101,getDeviceId:()=>stamp()?3:-1,getRepeatCount:()=>0,getMetaState:()=>0,getFlags:()=>0,
        getScanCode:()=>0,getUnicodeChar:()=>keyCharacter(code(),api.int(args[0]??0n)),getDisplayLabel:()=>keyLabel(code()),getNumber:()=>code()>=7&&code()<=16?48+code()-7:0};
      if((signature.endsWith(')I')||signature.endsWith(')C')) && name in ints)return {value:BigInt(ints[name]())};
      if(signature.endsWith(')J') && ['getEventTime','getDownTime'].includes(name)) {
        // The host's uptime stamp when it set one: the engine's own clock.
        return {value:stamp()||BigInt(Math.floor(performance.now()))};
      }
      if(name==='isSystem' && signature==='()Z')return {value:code()===4?1n:0n};
      if(name==='isFromSource' && signature==='(I)Z')return {value:(api.int(args[0])&0x101)===api.int(args[0])?1n:0n};
      if(['isCanceled','isTracking','isLongPress','isAltPressed','isShiftPressed','isCtrlPressed','isMetaPressed','isSymPressed','isFunctionPressed','isCapsLockOn','isNumLockOn','isScrollLockOn'].includes(name) && signature==='()Z')return {value:0n};
      if(name==='getCharacters' && signature==='()Ljava/lang/String;')return {value:0n};
      if(name==='getDevice')return {value:stamp()?inputDevice(3):0n};
    }
    // Android snapshots include all active fingers, stable IDs and the index
    // encoded in ACTION_POINTER_DOWN/UP. Copies own their complete snapshot.
    if(type==='android/view/MotionEvent' || type==='android/view/InputEvent') {
      const field=(name,sig='I')=>api.defineField('android/view/MotionEvent',name,sig,false,0n);
      const integer=(f,obj=self)=>api.int(api.jni(100,obj,field(f)));
      const count=(obj=self)=>integer('arcCount',obj)||1;
      if(name==='obtain' && signature==='(Landroid/view/MotionEvent;)Landroid/view/MotionEvent;') {
        const copy=api.newObject('android/view/MotionEvent');
        const fields=[['arcAction','I',100],['arcX','I',100],['arcY','I',100],['arcCount','I',100],['arcTime','J',101],['arcDownTime','J',101],
          ['arcMouse','I',100],['arcButtons','I',100],['arcScroll','I',100]];
        for(let i=0;i<count(args[0]);i++)for(const prefix of ['arcId','arcX','arcY'])fields.push([prefix+i,'I',100]);
        for(const [f,sig,slot] of fields)api.setField(copy,field(f,sig),api.jni(slot,args[0],field(f,sig)));
        return {value:copy};
      }
      const action=()=>integer('arcAction');
      const index=()=>api.int(args[0]??0n);
      const coordinate=prefix=>integer('arcCount')?integer(prefix+index()):integer(prefix);
      const x=()=>coordinate('arcX'),y=()=>coordinate('arcY');
      const pointerId=i=>integer('arcCount')?integer('arcId'+i):0;
      const time=(f='arcTime')=>BigInt.asIntN(64,BigInt(api.jni(101,self,field(f,'J'))));
      // A host-marked mouse (arcMouse): TOOL_TYPE_MOUSE, SOURCE_MOUSE, its
      // button state, and hover/scroll events that press nothing.
      const mouse=()=>integer('arcMouse')===1;
      const source=()=>mouse()?0x2002:0x1002;
      const pressure=()=>{const a=action()&255;return (a===1 || a===7 || a===8 || (a===6 && index()===(action()>>>8)))?0:1;};
      const ints={getAction:action,getActionMasked:()=>action()&255,getActionIndex:()=>action()>>>8,getPointerCount:count,
        getPointerId:()=>pointerId(index()),getToolType:()=>mouse()?3:1,getSource:source,getDeviceId:()=>mouse()?2:1,getHistorySize:()=>0,
        getButtonState:()=>mouse()?integer('arcButtons'):0,getActionButton:()=>mouse()&&[0,1].includes(action()&255)?(integer('arcButtons')||1):0,
        getMetaState:()=>0,getFlags:()=>0,getEdgeFlags:()=>0,
        findPointerIndex:()=>{for(let i=0;i<count();i++)if(pointerId(i)===index())return i;return -1;},
        getPointerIdBits:()=>{let bits=0;for(let i=0;i<count();i++)bits|=1<<pointerId(i);return bits;},
        getDisplayId:()=>0,getClassification:()=>0};
      const floats={getX:x,getY:y,getRawX:x,getRawY:y,getPressure:pressure,getSize:()=>0.05,
        getTouchMajor:()=>8,getTouchMinor:()=>8,getToolMajor:()=>8,getToolMinor:()=>8,getOrientation:()=>0,
        getXPrecision:()=>1,getYPrecision:()=>1,getAxisValue:()=>{const axis=api.int(args[0]??0n);
          return axis===0?x():axis===1?y():axis===2?pressure():axis===9?(integer('arcScroll')|0):0;}};
      const kind=signature.slice(signature.indexOf(')')+1);
      if(kind==='I' && name in ints)return {value:BigInt(ints[name]())};
      if(kind==='F' && name in floats)return {value:floats[name]()};
      if(kind==='J' && name==='getEventTime')return {value:time()};
      if(kind==='J' && name==='getDownTime')return {value:time('arcDownTime')};
      if(kind==='J' && name==='getEventTimeNano')return {value:time()*1000000n};
      if(kind==='Z' && name==='isFromSource')return {value:(api.int(args[0])&source())===api.int(args[0])?1n:0n};
      if(kind==='Z' && name==='isButtonPressed')return {value:mouse()&&(integer('arcButtons')&api.int(args[0]))?1n:0n};
      if(kind==='V' && name==='recycle')return {value:0n};
      if(name==='getDevice' && signature==='()Landroid/view/InputDevice;')return {value:inputDevice(mouse()?2:1)};
    }
    // The browser's input devices: a touchscreen (1), a mouse (2) and a
    // keyboard (3), so the engine knows a mouse is present and reads it as one.
    if(type==='android/view/InputDevice') {
      if(name==='getDeviceIds' && signature==='()[I')return {value:api.ints(Object.keys(inputDevices).map(Number))};
      if(name==='getDevice' && signature==='(I)Landroid/view/InputDevice;')return {value:inputDevice(api.int(args[0]))};
      const id=self?api.int(api.jni(100,self,api.defineField('android/view/InputDevice','arcId','I',false,0n))):0;
      const device=inputDevices[id];
      if(device) {
        if(name==='getId' && signature==='()I')return {value:BigInt(id)};
        if(name==='getSources' && signature==='()I')return {value:BigInt(device.sources)};
        if(name==='supportsSource' && signature==='(I)Z')return {value:(device.sources&api.int(args[0]))===api.int(args[0])?1n:0n};
        if(name==='getName' && signature==='()Ljava/lang/String;')return {value:api.newString(device.name)};
        if(name==='getDescriptor' && signature==='()Ljava/lang/String;')return {value:api.newString('browser-'+id)};
        if(['getVendorId','getProductId','getControllerNumber'].includes(name) && signature==='()I')return {value:0n};
        if(name==='getKeyboardType' && signature==='()I')return {value:id===3?2n:0n};
        if(['isVirtual','isExternal'].includes(name) && signature==='()Z')return {value:name==='isExternal'?1n:0n};
        // No ranges are described: callers fall back to the event values.
        if(name==='getMotionRange')return {value:0n};
        if(name==='getMotionRanges' && signature==='()Ljava/util/List;') {
          if(!noMotionRanges)noMotionRanges=api.newObject('java/util/ArrayList');
          return {value:noMotionRanges};
        }
        if(name==='isEnabled' && signature==='()Z')return {value:1n};
        if(name==='hasMicrophone' && signature==='()Z')return {value:0n};
      }
    }
    if(type==='android/content/res/Configuration') {
      if(name==='getLocales' && signature==='()Landroid/os/LocaleList;')return {value:localeList};
      if(name==='isScreenHdr' && signature==='()Z')return {value:0n};
    }
    if(type==='android/os/LocaleList') {
      if(['getDefault','getAdjustedDefault'].includes(name) && signature==='()Landroid/os/LocaleList;')return {value:localeList};
      if(name==='size' && signature==='()I')return {value:1n};
      if(name==='isEmpty' && signature==='()Z')return {value:0n};
      if(name==='get' && signature==='(I)Ljava/util/Locale;') {
        if(api.int(args[0])!==0){api.throwException('java/lang/IndexOutOfBoundsException',String(api.int(args[0])));return {value:0n};}
        return {value:locale};
      }
      if(name==='toLanguageTags' && signature==='()Ljava/lang/String;')return {value:api.newString(browserLocale.toString())};
    }
    if(type==='java/lang/String' && name==='<init>' && signature==='()V')return {value:api.newString('')};
    if(type==='java/lang/String') {
      const text=api.text(self);
      if(name==='length' && signature==='()I')return {value:BigInt(text.length)};
      if(name==='isEmpty' && signature==='()Z')return {value:text.length?0n:1n};
      if(name==='hashCode' && signature==='()I') {
        let hash=0;for(let i=0;i<text.length;i++)hash=(Math.imul(hash,31)+text.charCodeAt(i))|0;
        return {value:BigInt(hash)};
      }
      if(name==='charAt' && signature==='(I)C') {
        const at=api.int(args[0]);
        if(at<0 || at>=text.length){api.throwException('java/lang/StringIndexOutOfBoundsException',String(at));return {value:0n};}
        return {value:BigInt(text.charCodeAt(at))};
      }
      if(name==='substring' && (signature==='(I)Ljava/lang/String;' || signature==='(II)Ljava/lang/String;')) {
        const start=api.int(args[0]),end=args.length>1?api.int(args[1]):text.length;
        if(start<0 || end>text.length || start>end){api.throwException('java/lang/StringIndexOutOfBoundsException',`${start}..${end}`);return {value:0n};}
        return {value:api.newString(text.slice(start,end))};
      }
      if((name==='startsWith' && (signature==='(Ljava/lang/String;)Z' || signature==='(Ljava/lang/String;I)Z')) ||
         (name==='endsWith' && signature==='(Ljava/lang/String;)Z') ||
         (name==='contains' && signature==='(Ljava/lang/CharSequence;)Z')) {
        if(!args[0]){api.throwException('java/lang/NullPointerException','String argument');return {value:0n};}
        const other=api.text(args[0]),offset=args.length>1?api.int(args[1]):0;
        const match=name==='startsWith'?offset>=0 && offset<=text.length && text.startsWith(other,offset):
          name==='endsWith'?text.endsWith(other):text.includes(other);
        return {value:match?1n:0n};
      }
      if((name==='indexOf' || name==='lastIndexOf') &&
         (signature==='(Ljava/lang/String;)I' || signature==='(Ljava/lang/String;I)I')) {
        if(!args[0]){api.throwException('java/lang/NullPointerException','String argument');return {value:-1n};}
        const other=api.text(args[0]),offset=args.length>1?api.int(args[1]):name==='indexOf'?0:text.length;
        const at=name==='indexOf'?text.indexOf(other,Math.max(0,offset)):offset<0?-1:text.lastIndexOf(other,offset);
        return {value:BigInt(at)};
      }
      if(name==='trim' && signature==='()Ljava/lang/String;')return {value:api.newString(text.replace(/^[\u0000-\u0020]+|[\u0000-\u0020]+$/g,''))};
    }
    if(['com/cotl/port/MainActivity','android/app/Activity','android/app/Application','android/content/Context'].includes(type)) {
      if(name==='getObbDirs' && signature==='()[Ljava/io/File;') {
        const directory=api.call(self,'getObbDir','()Ljava/io/File;');
        return {value:api.array([directory],'java/io/File')};
      }
      if(name==='getExternalFilesDirs' && signature==='(Ljava/lang/String;)[Ljava/io/File;') {
        const directory=api.call(self,'getExternalFilesDir','(Ljava/lang/String;)Ljava/io/File;',[args[0]]);
        return {value:api.array([directory],'java/io/File')};
      }
      if(name==='getExternalCacheDirs' && signature==='()[Ljava/io/File;') {
        const directory=api.call(self,'getExternalCacheDir','()Ljava/io/File;');
        return {value:api.array([directory],'java/io/File')};
      }
    }
    if(type==='com/unity3d/player/PlayAssetDeliveryUnityWrapper') {
      // The APK contains the Unity wrapper but not AssetPackManager/Play Core.
      // Its original constructor catches ClassNotFoundException and leaves
      // its manager null; every game asset here is in the mounted APK.
      if(name==='init' && ['(Lcom/unity3d/player/UnityPlayer;Landroid/content/Context;)Lcom/unity3d/player/PlayAssetDeliveryUnityWrapper;',
          '(Landroid/content/Context;)Lcom/unity3d/player/PlayAssetDeliveryUnityWrapper;'].includes(signature)) {
        if(assetDelivery){api.throwException('java/lang/RuntimeException','PlayAssetDeliveryUnityWrapper.init() called twice');return {value:0n};}
        assetDelivery=api.newObject(type);return {value:assetDelivery};
      }
      if(name==='getInstance' && signature==='()Lcom/unity3d/player/PlayAssetDeliveryUnityWrapper;') {
        if(!assetDelivery)api.throwException('java/lang/RuntimeException','PlayAssetDeliveryUnityWrapper is not initialized');
        return {value:assetDelivery};
      }
      if(name==='playCoreApiMissing' && signature==='()Z')return {value:1n};
    }
    // One ContentResolver for the application. Queries through it still
    // reach strict dispatch and must be implemented by name.
    if(name==='getContentResolver' && signature==='()Landroid/content/ContentResolver;') {
      if(!contentResolver)contentResolver=api.newObject('android/content/ContentResolver');
      return {value:contentResolver};
    }
    // The settings provider of this virtual device: a name and an ID; any
    // other key is unset, as on a device that never wrote it.
    if(['android/provider/Settings$Secure','android/provider/Settings$System','android/provider/Settings$Global'].includes(type)) {
      const values={device_name:'ARMS web',android_id:'a7c0ffee5eed1234'};
      if(name==='getString' && signature==='(Landroid/content/ContentResolver;Ljava/lang/String;)Ljava/lang/String;') {
        const key=api.text(args[1]);
        return {value:Object.hasOwn(values,key)?api.newString(values[key]):0n};
      }
      if(['getInt','getLong','getFloat'].includes(name) && signature.startsWith('(Landroid/content/ContentResolver;Ljava/lang/String;') &&
         !signature.startsWith('(Landroid/content/ContentResolver;Ljava/lang/String;)'))return {value:args[2]};
    }
    if(type==='android/os/Environment') {
      // /game/files is the mounted, writable virtual filesystem used by the
      // original Context.getFilesDir/getExternalFilesDir implementations.
      if(name==='getExternalStorageState' && signature==='()Ljava/lang/String;')return {value:api.newString('mounted')};
      if(name==='isExternalStorageEmulated' && signature==='()Z')return {value:1n};
      if(name==='isExternalStorageRemovable' && signature==='()Z')return {value:0n};
    }
    if(type==='com/unity3d/player/UnityPlayerForActivityOrService' || type==='com/unity3d/player/UnityPlayer') {
      // The browser launcher owns the loading circle; there is no Android
      // ProgressBar window to create over the game canvas.
      if(name==='startActivityIndicator' && signature==='(I)V'){activityIndicator=api.int(args[0]);return {value:0n};}
      if(name==='stopActivityIndicator' && signature==='()V'){activityIndicator=0;return {value:0n};}
      // Unity removes its preserved splash view once a frame is ready; the
      // canvas has no such view over it.
      if(name==='hidePreservedContent' && signature==='()V')return {value:0n};
      // Startup has no browser text-input surface or Android soft keyboard.
      if(name==='hideSoftInput' && signature==='()V')return {value:0n};
      // Unity pauses audio during telephone calls; a browser page has no call
      // state to listen to, so there is nothing to register.
      if(['addPhoneCallListener','removePhoneCallListener'].includes(name) && signature==='()V')return {value:0n};
      // The original APK has no unity.arcore-enable metadata. Its Java
      // initializeGoogleAr() therefore returns false before creating ARCore.
      if(name==='initializeGoogleAr' && signature==='()Z')return {value:0n};
      if(signature==='()Z' && ['shouldSetGameState','getAutoSetGameStateEnabled','shouldReportFullyDrawn',
         'getAutoReportFullyDrawnEnabled','getARCoreEnabled','isUaaLUseCase'].includes(name))return {value:0n};
      if(name==='getUaaLLaunchProcessType' && signature==='()I')return {value:0n};
      if(name==='getLaunchURL' && signature==='()Ljava/lang/String;')return {value:0n};
      if(name==='getNetworkProxySettings' && signature==='(Ljava/lang/String;)Ljava/lang/String;')return {value:0n};
    }
    if(type==='android/util/Log') {
      // Exceptions here are "class: message" text; the browser has no Java
      // frames to append, so the trace is the throwable's own line.
      if(name==='getStackTraceString' && signature==='(Ljava/lang/Throwable;)Ljava/lang/String;') {
        if(!args[0])return {value:api.newString('')};
        const text=api.text(args[0]),split=text.indexOf(': ');
        return {value:api.newString(split<0?text.replace(/\//g,'.'):text.slice(0,split).replace(/\//g,'.')+text.slice(split))};
      }
      const levels={v:'debug',d:'debug',i:'info',w:'warn',e:'error'};
      if(levels[name] && (signature==='(Ljava/lang/String;Ljava/lang/String;)I' ||
         signature==='(Ljava/lang/String;Ljava/lang/String;Ljava/lang/Throwable;)I')) {
        const extra=args[2]?' '+api.text(args[2]):'';
        const tag=args[0]?api.text(args[0]):'null',message=args[1]?api.text(args[1]):'null';
        console[levels[name]](`[android ${name}] ${tag}: ${message}${extra}`);
        return {value:1n};
      }
    }
    if(type==='java/lang/System') {
      // Workers have their own performance origins; adding timeOrigin keeps
      // nanoTime monotonic and comparable between the threads that call it.
      if(name==='nanoTime' && signature==='()J')
        return {value:BigInt(Math.floor((performance.timeOrigin+performance.now())*1e6))};
      if(name==='currentTimeMillis' && signature==='()J')return {value:BigInt(Date.now())};
    }
    if(type==='java/util/Locale') {
      if(name==='getDefault'&& signature==='()Ljava/util/Locale;')return {value:locale};
      if(signature==='()Ljava/lang/String;') {
        if(name==='getLanguage')return {value:api.newString(browserLocale.language)};
        if(name==='getCountry')return {value:api.newString(browserLocale.region || '')};
        if(name==='toLanguageTag')return {value:api.newString(browserLocale.toString())};
        if(name==='toString')return {value:api.newString(browserLocale.toString().replace(/-/g,'_'))};
      }
    }
    if(['com/cotl/port/MainActivity','android/app/Activity','android/app/Application','android/content/Context'].includes(type) &&
       name==='getSystemService' && signature==='(Ljava/lang/String;)Ljava/lang/Object;') {
      const service=api.text(args[0]);
      if(service==='audio') {
        if(!audioManager) {
          audioManager=api.newObject('android/media/AudioManager');
          focusField=api.defineField('android/media/AudioManager','focusListener','Landroid/media/AudioManager$OnAudioFocusChangeListener;',false,0n);
        }
        return {value:audioManager};
      }
      const classes={display:'android/hardware/display/DisplayManager',input:'android/hardware/input/InputManager',
        power:'android/os/PowerManager',media_router:'android/media/MediaRouter'};
      if(classes[service]) {
        if(!services[service])services[service]=api.newObject(classes[service]);
        return {value:services[service]};
      }
      console.error('[cotl browser Java] no system service',service);
    }
    // One display, no presentation routes, no extra input devices: listeners
    // are accepted and, with nothing ever changing, never called.
    if((type==='android/hardware/display/DisplayManager' &&
        ((name==='registerDisplayListener' && signature==='(Landroid/hardware/display/DisplayManager$DisplayListener;Landroid/os/Handler;)V') ||
         (name==='unregisterDisplayListener' && signature==='(Landroid/hardware/display/DisplayManager$DisplayListener;)V'))) ||
       (type==='android/hardware/input/InputManager' &&
        ((name==='registerInputDeviceListener' && signature==='(Landroid/hardware/input/InputManager$InputDeviceListener;Landroid/os/Handler;)V') ||
         (name==='unregisterInputDeviceListener' && signature==='(Landroid/hardware/input/InputManager$InputDeviceListener;)V'))) ||
       (type==='android/media/MediaRouter' &&
        ((name==='addCallback' && signature==='(ILandroid/media/MediaRouter$Callback;)V') ||
         (name==='removeCallback' && signature==='(Landroid/media/MediaRouter$Callback;)V'))))return {value:0n};
    if(type==='android/view/Display') {
      // A 60 Hz panel's composition deadline: one vsync period less ~2 ms.
      if(name==='getPresentationDeadlineNanos' && signature==='()J')return {value:14666667n};
      if(name==='getMode' && signature==='()Landroid/view/Display$Mode;') {
        if(!displayMode){displayMode=api.newObject('android/view/Display$Mode');modeDisplay=self;}
        return {value:displayMode};
      }
      if(name==='getSupportedModes' && signature==='()[Landroid/view/Display$Mode;') {
        if(!displayMode){displayMode=api.newObject('android/view/Display$Mode');modeDisplay=self;}
        return {value:api.array([displayMode],'android/view/Display$Mode')};
      }
    }
    if(type==='android/view/Display$Mode') {
      if(name==='getModeId' && signature==='()I')return {value:1n};
      if(name==='getPhysicalWidth' && signature==='()I')return {value:api.call(modeDisplay,'getWidth','()I')};
      if(name==='getPhysicalHeight' && signature==='()I')return {value:api.call(modeDisplay,'getHeight','()I')};
      if(name==='getRefreshRate' && signature==='()F')return {value:60};
    }
    if(type==='android/content/pm/PackageManager' && name==='hasSystemFeature' &&
       (signature==='(Ljava/lang/String;)Z' || signature==='(Ljava/lang/String;I)Z')) {
      // A browser canvas device: pointer/touch input, a landscape screen and
      // audio output. No Vulkan (the port renders through WebGL's GLES),
      // no TV/automotive/VR, no telephony or sensors hardware.
      const feature=api.text(args[0]);
      const present=['android.hardware.touchscreen','android.hardware.touchscreen.multitouch',
        'android.hardware.faketouch','android.hardware.screen.landscape','android.hardware.audio.output'];
      return {value:present.includes(feature)?1n:0n};
    }
    if(type==='android/net/Uri' && name==='encode' && signature==='(Ljava/lang/String;)Ljava/lang/String;') {
      // Android leaves [A-Za-z0-9_-!.~'()*] as is and percent-encodes UTF-8
      // otherwise: exactly encodeURIComponent's unreserved set.
      return {value:args[0]?api.newString(encodeURIComponent(api.text(args[0]))):0n};
    }
    if(type==='android/net/Uri' && name==='decode' && signature==='(Ljava/lang/String;)Ljava/lang/String;') {
      if(!args[0])return {value:0n};
      // Uri.decode preserves plus signs and replaces malformed UTF-8 rather
      // than throwing URIError (AOSP Uri/UriCodec, convertPlus=false).
      const input=api.text(args[0]),decoder=new TextDecoder('utf-8',{ignoreBOM:true});
      let decoded='',octets=[];
      const flush=()=>{if(octets.length){decoded+=decoder.decode(new Uint8Array(octets));octets=[];}};
      for(let i=0;i<input.length;) {
        const ch=input[i++];
        if(ch!=='%'){flush();decoded+=ch;continue;}
        let value=0;
        for(let digit=0;digit<2;digit++) {
          if(i===input.length){flush();decoded+='\ufffd';return {value:api.newString(decoded)};}
          const hex=input[i++];
          if(!/^[0-9a-f]$/i.test(hex)){flush();decoded+='\ufffd';break;}
          value=value*16+parseInt(hex,16);
        }
        octets.push(value);
      }
      flush();return {value:api.newString(decoded)};
    }
    // Plain value holders whose no-argument constructors only zero fields.
    if(name==='<init>' && signature==='()V' && ['android/util/DisplayMetrics','android/graphics/Point','android/graphics/Rect',
       'android/graphics/RectF','android/app/ActivityManager$MemoryInfo','java/lang/Object'].includes(type))return {value:api.newObject(type)};
    if(type==='android/hardware/display/DisplayManager' && name==='getDisplay' && signature==='(I)Landroid/view/Display;') {
      // Display 0 is the platform's one display (the same object a View reports).
      if(api.int(args[0])!==0)return {value:0n};
      if(!surfaceView)surfaceView=api.newObject('android/view/SurfaceView');
      return {value:api.call(surfaceView,'getDisplay','()Landroid/view/Display;')};
    }
    if(type==='android/media/MediaRouter' && name==='getSelectedRoute' && signature==='(I)Landroid/media/MediaRouter$RouteInfo;') {
      if(!defaultRoute)defaultRoute=api.newObject('android/media/MediaRouter$RouteInfo');
      return {value:defaultRoute};
    }
    if(type==='android/media/MediaRouter$RouteInfo' && name==='getPresentationDisplay' && signature==='()Landroid/view/Display;')return {value:0n};
    if(type==='android/os/PowerManager' && name==='isSustainedPerformanceModeSupported' && signature==='()Z')return {value:0n};
    if(type==='android/media/AudioManager') {
      // The app-local music route starts at full gain. Browser/OS output
      // volume remains under the user's browser and system controls.
      if(signature==='(I)I' && api.int(args[0])===3 && ['getStreamVolume','getStreamMaxVolume','getStreamMinVolume'].includes(name))
        return {value:name==='getStreamMinVolume'?0n:15n};
      if(name==='isStreamMute' && signature==='(I)Z' && api.int(args[0])===3)return {value:0n};
      if(name==='requestAudioFocus' && signature==='(Landroid/media/AudioManager$OnAudioFocusChangeListener;II)I') {
        // This port coordinates its own audio clients. Browser/OS audio policy
        // and autoplay permission remain under the browser's control.
        if(focusOwner && focusOwner!==args[0])return {value:0n};
        focusOwner=args[0];
        if(!focusField)focusField=api.defineField('android/media/AudioManager','focusListener','Landroid/media/AudioManager$OnAudioFocusChangeListener;',false,0n);
        api.setField(self,focusField,focusOwner);return {value:1n};
      }
      if(name==='abandonAudioFocus' && signature==='(Landroid/media/AudioManager$OnAudioFocusChangeListener;)I') {
        if(args[0]===focusOwner){focusOwner=0n;api.setField(self,focusField,0n);}
        return {value:1n};
      }
      if(name==='getProperty' && signature==='(Ljava/lang/String;)Ljava/lang/String;')return {value:0n};
    }
    if(/^java\/(lang|io|util)\/.*(Exception|Error)$/.test(type) && signature==='()Ljava/lang/String;') {
      const text=api.text(self),split=text.indexOf(': ');
      if(name==='toString')return {value:api.newString(split<0?text.replace(/\//g,'.'):text.slice(0,split).replace(/\//g,'.')+text.slice(split))};
      if(name==='getMessage' || name==='getLocalizedMessage')return {value:split<0?0n:api.newString(text.slice(split+2))};
    }
    if(name==='findLibrary' && signature==='(Ljava/lang/String;)Ljava/lang/String;' &&
       ['java/lang/ClassLoader','dalvik/system/BaseDexClassLoader','dalvik/system/PathClassLoader'].includes(type)) {
      // The launcher preloads the APK's native libraries at /lib<name>.so
      // (ApplicationInfo.nativeLibraryDir is "/"); others are not packaged.
      const library=api.text(args[0]);
      return {value:['main','unity','il2cpp'].includes(library)?api.newString(`/lib${library}.so`):0n};
    }
    if(type==='com/unity3d/player/UnityAccessibilityDelegate') {
      // The original creates the delegate and installs it on the player's
      // view; the browser canvas exposes no Android accessibility tree, so the
      // delegate exists and has no screen reader to report to.
      if(name==='init' && signature==='(Lcom/unity3d/player/UnityPlayer;)Lcom/unity3d/player/UnityAccessibilityDelegate;') {
        if(!accessibility)accessibility=api.newObject(type);
        return {value:accessibility};
      }
      if(signature==='()V' && ['notifyLayoutChanged','notifyNodeAdded','notifyNodeRemoved','clearAccessibilityFocus'].includes(name))return {value:0n};
    }
    if(type==='android/content/res/Resources' && name==='getIdentifier' &&
       signature==='(Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;)I') {
      // Only the player's own SurfaceView id is generated here (the APK's
      // R.id value is not needed: findViewById below is its only consumer).
      // Everything else is 0, Android's "no such resource".
      return {value:api.text(args[0])==='unitySurfaceView' && api.text(args[1])==='id'?BigInt(surfaceViewId):0n};
    }
    if(name==='findViewById' && signature==='(I)Landroid/view/View;') {
      if(api.int(args[0])!==surfaceViewId)return {value:0n};
      if(!surfaceView)surfaceView=api.newObject('android/view/SurfaceView');
      return {value:surfaceView};
    }
    if((type==='android/view/View' || type==='android/view/SurfaceView') &&
       (name==='addOnLayoutChangeListener' || name==='removeOnLayoutChangeListener') &&
       signature==='(Landroid/view/View$OnLayoutChangeListener;)V')return {value:0n};
    if(type==='android/view/Window') {
      // Window flags (keep-screen-on, fullscreen) have no browser equivalent;
      // the values are kept so reads reflect what the game set.
      if(name==='setFlags' && signature==='(II)V'){windowFlags=(windowFlags&~api.int(args[1]))|(api.int(args[0])&api.int(args[1]));return {value:0n};}
      if(name==='addFlags' && signature==='(I)V'){windowFlags|=api.int(args[0]);return {value:0n};}
      if(name==='clearFlags' && signature==='(I)V'){windowFlags&=~api.int(args[0]);return {value:0n};}
    }
    if(type==='android/view/View' || type==='android/view/SurfaceView') {
      // Laid out at the origin, filling the canvas, attached and visible.
      if(signature==='()I') {
        if(['getLeft','getTop','getScrollX','getScrollY','getVisibility','getPaddingLeft','getPaddingTop',
            'getPaddingRight','getPaddingBottom'].includes(name))return {value:0n};
        if(name==='getRight' || name==='getMeasuredWidth')return {value:api.call(self,'getWidth','()I')};
        if(name==='getBottom' || name==='getMeasuredHeight')return {value:api.call(self,'getHeight','()I')};
      }
      if(signature==='()F' && ['getX','getY','getTranslationX','getTranslationY'].includes(name))return {value:0};
      if(signature==='()Z' && ['isShown','hasWindowFocus','isAttachedToWindow','hasFocus','isLaidOut'].includes(name))return {value:1n};
      // Android view state (layout requests, insets, focus, z-order, listeners
      // for events the canvas delivers through the input path) has no effect
      // on a browser canvas. Each such call is accepted and named once.
      if(signature.endsWith(')V') && /^(set|request|invalidate|bringToFront|forceLayout)/.test(name)) {
        if(!viewCalls.has(name)){viewCalls.add(name);console.log('[cotl browser Java] View.'+name+' has no browser effect');}
        return {value:0n};
      }
    }
    if(type==='android/view/View') {
      if(name==='setSystemUiVisibility' && signature==='(I)V'){systemUi=api.int(args[0]);return {value:0n};}
      if(name==='getSystemUiVisibility' && signature==='()I')return {value:BigInt(systemUi)};
      if(name==='setKeepScreenOn' && signature==='(Z)V')return {value:0n};
      if(name==='setOnSystemUiVisibilityChangeListener' && signature==='(Landroid/view/View$OnSystemUiVisibilityChangeListener;)V')return {value:0n};
    }
    if(type==='android/os/Process' && name==='setThreadPriority' &&
       (signature==='(II)V' || signature==='(I)V')) {
      const priority=api.int(args[signature==='(II)V'?1:0]);
      // Android lets an app set its own threads' nice values; browser workers
      // have no priority, so a valid value is accepted and has no effect.
      if(priority < -20 || priority > 19)
        api.throwException('java/lang/IllegalArgumentException','Thread priority is outside [-20, 19]');
      return {value:0n};
    }
  }
};
