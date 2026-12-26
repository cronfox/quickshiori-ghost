import { KirariCore } from './kiraricore.js';
import { SakuraScriptBuilder } from "./sakurascriptbuilder.mjs";
import * as std from 'qjs:std';
import * as os from 'qjs:os';
import * as quickshiori from "quickshiori"
import 'url-search-params-polyfill';

import { MediaSession } from "winrtmc.dll";
import {loadShioriEcho} from "./shioriEcho.js";
// import { initDivingFish } from "./diving-fish.js";


const ms = new MediaSession()
const app = new KirariCore({ protocol: 'SHIORI' });
ms.onChanged(()=>{return true})
// ── 在这里注册事件监听器 ──────────────────────────────────────────────────
function notifyHubMiddleware(ctx, next) {
	ctx.app.notifyHub = ctx.app.notifyHub || {}
	if (ctx.req.method == "NOTIFY") {
		ctx.app.notifyHub[ctx.req.headers["ID"]] = ctx.req.reference
	}
	ctx.notify = ctx.app.notifyHub
	next(ctx)
}
app.use(notifyHubMiddleware)


/**
 * 
 * @param {shioriContext} ctx 
 * @param {*} next 
 */
function HasEventMiddleWare(ctx, next) {
	if (ctx.app.config.hemwloaded == undefined) {
		ctx.app.config.hemwloaded = true
		ctx.app.get("Has_Event", (ctx) => {
			ctx.res.code = 200;
			let result = []
			for (const key in ctx.app.eventListener.GET) {
				result.push(key)
			}
			for (const key in ctx.app.eventListener.NOTIFY) {
				result.push(key)
			}
			if (result.findIndex(str => str == ctx.req.reference[0]) == -1) {
				ctx.res.headers["X-SSTP-PassThru-Result"] = "0"
			} else {
				ctx.res.headers["X-SSTP-PassThru-Result"] = "1"
			}
		})
		ctx.app.get("Get_Supported_Events", (ctx) => {
			ctx.res.code = 200;
			let result = []
			for (const key in ctx.app.eventListener.GET) {
				result.push(key)
			}
			for (const key in ctx.app.eventListener.NOTIFY) {
				result.push(key)
			}
			ctx.res.headers["X-SSTP-PassThru-local"] = result.join(",")
			ctx.res.headers["X-SSTP-PassThru-external"] = ""
		})
	}
	next(ctx)
}

app.use(HasEventMiddleWare)
    loadShioriEcho(app,{
		commandLog:true,
		commandLogPath: globalThis.__shiori_dir+ "/repl.log"
    })

// 初始化 Diving-Fish 中间件
// initDivingFish(app);
	
import { initMenu } from "./menu.js";
initMenu(app)

import { initFMOmw } from "./fmo.js";
initFMOmw(app)

import { initAnchor } from './anchor.js';
initAnchor(app)

import { initEmbedTest } from './embedtest.js';
initEmbedTest(app)

// 其他事件监听器
app.get('OnBoot', (ctx) => {
    ctx.res.body = new SakuraScriptBuilder().scope(0).text("Hello, KirariCore!").end().toString();

});
app.get("OnSecondChange", (ctx) => {
    ms.poll()
    ctx.res.code = 204; // No Content
})
app.get("OnMouseClick", (ctx) => {
	let [x,y,_,scope,isC,key,method] = ctx.req.reference
	if(key == 0 && scope == 0){
		ctx.res.body = new SakuraScriptBuilder().raiseEvent("OnMenuOpen").end().toString()
		return
	}else if(scope == 1){
		ctx.res.body = new SakuraScriptBuilder().scope(1).text(`Mouse Clicked at (${x}, ${y}) with button ${key} and method ${method} in scope ${scope}`).end().toString()
	}
})

app.get("OnMusicPlayEx", (ctx) => {
	const [title, artist,...addMetas] = ctx.req.reference
	let metas = {}
	addMetas.forEach(meta => {
	let [key, value] = meta.split("\x01", 2)
	metas[key] = value
	})
	let body = new SakuraScriptBuilder().scope(0).text(`Now Playing: ${title} by ${artist}`)
	if(metas.artwork){
		body = body.newLine().text("封面").newLine().balloonInlineImage(metas.artwork)
	}
	ctx.res.body = body.end().toString()
	quickshiori.log("info",JSON.stringify({title,artist,metas}))
})


globalThis.__shiori_load = function (dirPath) {
    return true;
};
globalThis.__shiori_request = function (rawRequest) {
    let res = app.dispatch(rawRequest);
	return res;
};

globalThis.__shiori_unload = function () {
    return true;
};


// 初始化完成
console.log("index.js 加载完成");
