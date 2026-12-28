import { Capacitor, registerPlugin, SystemBars, SystemBarsStyle } from '@capacitor/core';
export const isNativeAndroid=Capacitor.isNativePlatform()&&Capacitor.getPlatform()==='android';
export const AndroidSensors=registerPlugin('CalonsSensors');
const DARK_THEMES=new Set(['night','cockpit','carbon']);

export function setSystemBarTheme(theme) {
 if(isNativeAndroid) return SystemBars.setStyle({style:DARK_THEMES.has(theme)?SystemBarsStyle.Dark:SystemBarsStyle.Light}).catch(()=>{});
}
