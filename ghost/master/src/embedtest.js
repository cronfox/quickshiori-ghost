import { SakuraScriptBuilder } from "./sakurascriptbuilder.mjs";


/**
 * @param {import('./kiraricore.js').KirariCore} app 
 */
export function initEmbedTest(app) {
    app.get("OnEmbedTestStart", (ctx) => {
        ctx.res.body = (new SakuraScriptBuilder())
            .text("这是一个测试用的嵌入事件，点击下面的按钮可以触发一个新的事件")
            .newLine()
            .choice("点我！", "OnEmbedTestEmbeds")
            .newLine()
            .text("如果你看到了这个文本，说明嵌入事件没有被正确触发")
        ctx.res.code = 200
    })
    app.get("OnEmbedTestEmbeds", (ctx) => {
        let [embedId] = ctx.req.reference
        ctx.res.body = (new SakuraScriptBuilder()).setQuickSection(true).embedEvent("OnEmbedTestEmbed",1000)
        ctx.res.code = 200
    })
    app.get("OnEmbedTestEmbed", (ctx) => {
        let [embedId] = ctx.req.reference
        if(embedId == undefined||isNaN(parseInt(embedId))||parseInt(embedId)<1){
            ctx.res.body = (new SakuraScriptBuilder()).text("嵌入事件结束!")
            return
        }
        ctx.res.body = (new SakuraScriptBuilder()).text(`这是嵌入事件${embedId}`).embedEvent("OnEmbedTestEmbed",parseInt(embedId)-1)
        ctx.res.code = 200
    })
}
