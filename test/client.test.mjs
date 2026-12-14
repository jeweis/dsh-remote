import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
test('client registers one peer settings section, bilingual labels and a disposable scoped stylesheet', async () => {
  let plugin, dictionaries, style, appended, removed = false; const registrations = [], disposers = []
  const document = { createElement() { style = { dataset: {}, remove() { removed = true } }; return style }, head: { appendChild(node) { appended = node } } }
  vm.runInNewContext(await readFile(new URL('../client.js', import.meta.url), 'utf8'), {
    window: { __ModuleLoader__: { load({ id, factory }) { assert.equal(id, '@jeweis/dsh-remote'); plugin = factory(name => { assert.equal(name, 'react'); return {} }) } } }, document, AbortController, fetch: async () => ({ ok: false }),
  })
  plugin.apply({
    locale: { register(ns, value) { assert.equal(ns, 'dsh-remote'); dictionaries = value; return () => {} }, bind() { return key => dictionaries.zh[key] } },
    effect(fn) { disposers.push(fn()) },
    slots: { inject(name, fn) { assert.equal(name, 'settings.section'); fn() }, register(options) { registrations.push(options) } },
  })
  assert.equal(registrations.length, 1)
  assert.equal(registrations[0].id, 'dsh-remote')
  assert.equal(registrations[0].order, 5)
  assert.equal(registrations[0].label(), '远程访问')
  assert.deepEqual(Object.keys(dictionaries.zh).sort(), Object.keys(dictionaries.en).sort())
  assert.equal(appended, style)
  assert.match(style.textContent, /\.dsh-remote/)
  assert.match(style.textContent, /@container/)
  assert.ok(!style.textContent.includes('body{'))
  disposers.forEach(fn => fn?.())
  assert.equal(removed, true)
})

test('connection edits keep generated URLs in sync, preserve custom URLs and explain first-run actions', async () => {
  let Panel, hooks, cursor
  const settings = { host: '127.0.0.1', port: 3443, transport: 'https', origin: 'https://127.0.0.1:3443', additionalOrigins: [], certFile: '', keyFile: '' }
  const state = { configured: false, settings, running: false, blacklist: [], attempts: [], network: { addresses: [], interfaces: [] } }
  const React = {
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
    useState(initial) { const index = cursor++; if (!(index in hooks)) hooks[index] = typeof initial === 'function' ? initial() : initial; return [hooks[index], value => { hooks[index] = typeof value === 'function' ? value(hooks[index]) : value }] },
    useEffect() {}, useRef: current => ({ current }), useId: () => 'test',
  }
  let plugin
  vm.runInNewContext(await readFile(new URL('../client.js', import.meta.url), 'utf8'), { window: { __ModuleLoader__: { load({ factory }) { plugin = factory(() => React) } } } })
  plugin.apply({ effect() {}, locale: { bind: () => key => key }, slots: { inject(_, callback) { callback() }, register(_, component) { Panel = component } } })
  const render = (tab, draft = settings) => { hooks = [state, draft, tab]; cursor = 0; return Panel({ t: key => key }) }
  const nodes = tree => tree && typeof tree === 'object' ? [tree, ...tree.children.flat(Infinity).flatMap(nodes)] : []
  let tree = render('connection')
  let port = nodes(tree).find(node => node.type === 'input' && node.props.type === 'number')
  port.props.onChange({ target: { value: '3555' } })
  assert.equal(hooks[1].origin, 'https://127.0.0.1:3555')
  tree = render('connection', { ...settings, origin: 'https://remote.example.test:4443' })
  port = nodes(tree).find(node => node.type === 'input' && node.props.type === 'number')
  port.props.onChange({ target: { value: '3555' } })
  assert.equal(hooks[1].origin, 'https://remote.example.test:4443')
  tree = render('overview')
  assert.ok(nodes(tree).some(node => node.type === 'button' && node.children.includes('setupSecurity')))
  assert.ok(!nodes(tree).some(node => node.type === 'button' && node.children.includes('start')))
  assert.ok(!nodes(tree).some(node => node.type === 'select'))
})

test('activity tracking starts globally only for authenticated remote pages and aborts on plugin disposal', async () => {
  const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
  for (const mode of ['remote', 'local', 'disposed']) {
    let plugin, resolveProbe
    const appended = [], disposers = [], stopped = []
    const document = { createElement(type) { return { type, dataset: {}, remove() { this.removed = true } } }, head: { appendChild(node) { appended.push(node) } } }
    const response = { ok: true, headers: { get: () => 'application/json' }, json: async () => ({ remoteSession: mode !== 'local' }) }
    vm.runInNewContext(source, {
      window: { dispatchEvent: event => stopped.push(event.type), __ModuleLoader__: { load({ factory }) { plugin = factory(() => ({})) } } },
      document, AbortController, Event, fetch: () => mode === 'disposed' ? new Promise(resolve => { resolveProbe = resolve }) : Promise.resolve(response),
    })
    plugin.apply({ effect(fn) { disposers.push(fn()) }, locale: { register() {}, bind: () => key => key }, slots: { inject(_, fn) { fn() }, register() {} } })
    if (mode === 'disposed') { disposers.forEach(fn => fn?.()); resolveProbe(response) }
    for (let n = 0; n < 8; n++) await Promise.resolve()
    const scripts = appended.filter(node => node.type === 'script')
    assert.equal(scripts.length, mode === 'remote' ? 1 : 0)
    if (mode === 'remote') {
      assert.equal(scripts[0].src, '/__dsh_remote/activity.js')
      disposers.forEach(fn => fn?.())
      assert.equal(scripts[0].removed, true)
      assert.deepEqual(stopped, ['dsh-remote:stop-activity'])
    }
  }
})

test('proxy UI preserves mode drafts, decouples external URL from listener port, validates and reviews before writing', async () => {
  let Panel, plugin, cursor = 0, hooks = []
  const settings = { deployment:'reverse-proxy',transport:'http',trustedProxyIPs:['127.0.0.1'],host:'127.0.0.1',port:3443,origin:'https://remote.example.test:1443',additionalOrigins:[],certFile:'',keyFile:'' }
  const state = { configured:true,settings,running:false,blacklist:[],attempts:[],network:{addresses:[],interfaces:[]} }
  const React = {
    createElement:(type,props,...children)=>({type,props:props??{},children}),useId:()=> 'test',useRef:current=>({current}),useEffect(){},
    useState(initial){const i=cursor++;if(!(i in hooks))hooks[i]=typeof initial==='function'?initial():initial;return[hooks[i],value=>{hooks[i]=typeof value==='function'?value(hooks[i]):value}]},
  }
  vm.runInNewContext(await readFile(new URL('../client.js',import.meta.url),'utf8'), {window:{__ModuleLoader__:{load({factory}){plugin=factory(()=>React)}}},requestAnimationFrame:callback=>callback(),URL})
  plugin.apply({effect(){},locale:{bind:()=>key=>key},slots:{inject(_,fn){fn()},register(_,component){Panel=component}}})
  hooks=[state,{...settings},'connection']
  const render=()=>{cursor=0;return Panel({t:key=>key})},nodes=tree=>tree&&typeof tree==='object'?[tree,...tree.children.flat(Infinity).flatMap(nodes)]:[]
  let tree=render()
  nodes(tree).find(node=>node.type==='input'&&node.props.type==='number').props.onChange({target:{value:'4555'}})
  assert.equal(hooks[1].origin,settings.origin)
  tree=render();nodes(tree).find(node=>node.type==='form').props.onSubmit({preventDefault(){}})
  assert.equal(hooks[24],true,'valid proxy needs no local certificate and enters review before saving')
  tree=render();assert.ok(nodes(tree).some(node=>node.type==='dd'&&node.children.includes('http://127.0.0.1:4555')))
  nodes(tree).find(node=>node.type==='button'&&node.children.includes('backEdit')).props.onClick()
  tree=render();nodes(tree).filter(node=>node.type==='input'&&node.props.type==='radio')[1].props.onChange()
  tree=render();nodes(tree).find(node=>node.type==='form').props.onSubmit({preventDefault(){}})
  assert.equal(hooks[25].certFile,'requiredFile');assert.equal(hooks[25].keyFile,'requiredFile')
  tree=render();nodes(tree).filter(node=>node.type==='input'&&node.props.type==='radio')[2].props.onChange()
  assert.equal(hooks[1].port,'4555');assert.equal(hooks[1].origin,settings.origin)
  hooks[1]={...hooks[1],host:'192.168.0.10',trustedProxyIPs:[]}
  tree=render();nodes(tree).find(node=>node.type==='form').props.onSubmit({preventDefault(){}})
  assert.equal(hooks[25].trustedProxyIPs,'invalidProxies')
})

test('server validation leaves review, marks the field and shows localized guidance instead of raw English', async () => {
  for (const serverError of [{ error:'listen EADDRINUSE: internal diagnostics',errorCode:'portInUse',field:'port' }, { error:'LAN HTTP requires a private IP and explicit acknowledgement of unencrypted access' }]) {
    let Panel,plugin,cursor=0,hooks=[]
    const settings={deployment:'reverse-proxy',transport:'http',trustedProxyIPs:['127.0.0.1'],host:'127.0.0.1',port:3443,origin:'https://remote.example.test:1443',additionalOrigins:[],certFile:'',keyFile:''}
    const state={configured:true,settings,running:true,blacklist:[],attempts:[],network:{addresses:[],interfaces:[]}}
    const React={createElement:(type,props,...children)=>({type,props:props??{},children}),useId:()=> 'test',useRef:current=>({current}),useEffect(){},useState(initial){const i=cursor++;if(!(i in hooks))hooks[i]=typeof initial==='function'?initial():initial;return[hooks[i],value=>{hooks[i]=typeof value==='function'?value(hooks[i]):value}]}}
    vm.runInNewContext(await readFile(new URL('../client.js',import.meta.url),'utf8'),{window:{__ModuleLoader__:{load({factory}){plugin=factory(()=>React)}}},fetch:async()=>({status:400,ok:false,json:async()=>serverError}),requestAnimationFrame:callback=>callback(),URL})
    plugin.apply({effect(){},locale:{bind:()=>key=>'localized:'+key},slots:{inject(_,fn){fn()},register(_,component){Panel=component}}})
    hooks=[state,{...settings,origin:'https://harness.example.test:1443'},'connection'];hooks[24]=true
    const nodes=tree=>tree&&typeof tree==='object'?[tree,...tree.children.flat(Infinity).flatMap(nodes)]:[]
    const render=()=>{cursor=0;return Panel({t:key=>'localized:'+key})}
    let tree=render()
    await nodes(tree).find(node=>node.type==='button'&&node.children.includes('localized:confirmRestart')).props.onClick()
    assert.equal(hooks[4],serverError.errorCode?'localized:portInUse':'localized:backendOutdated')
    assert.equal(hooks[26],serverError.error)
    if(serverError.field){assert.equal(hooks[24],false);assert.equal(hooks[25].port,'localized:portInUse')}
    tree=render();assert.ok(nodes(tree).some(node=>node.type==='summary'&&node.children.includes('localized:technicalDetails')))
  }
})
