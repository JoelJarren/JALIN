import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three/examples/jsm/loaders/GLTFLoader.js';
import { RigController } from '../model/RigController.js';
import { Poses } from '../model/poses.js';

// The landing page and dashboard share one viewer. The dashboard recreates its
// stage on navigation, so move the canvas to the new stage when it opens.
const modelUrl = new URL('../model/Pria.glb', import.meta.url).href;
let stage = null, viewer = null, loading = null, resizeObserver = null;
let visibilityObserver = null, frame = 0, lastTime = 0, visible = false, letter = '';

function setPose(value) {
    letter = /^[A-Z]$/.test(value || '') ? value : '';
    if (!viewer) return;
    viewer.rig.resetAllPose();
    if (letter && typeof Poses[letter] === 'function') Poses[letter](viewer.rig);
    else viewer.rig.idlePose();
}

function resize() {
    if (!viewer || !stage?.isConnected) return;
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    viewer.camera.aspect = width / height;
    viewer.camera.updateProjectionMatrix();
    viewer.renderer.setSize(width, height);
}

function render(time) {
    frame = 0;
    if (!viewer || !stage?.isConnected) return;
    if (visible && !document.hidden) {
        const delta = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 0;
        viewer.rig.update(delta, time / 1000);
        viewer.renderer.render(viewer.scene, viewer.camera);
        lastTime = time;
    } else lastTime = 0;
    frame = requestAnimationFrame(render);
}

async function createViewer() {
    const gltf = await new GLTFLoader().loadAsync(modelUrl);
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.domElement.setAttribute('aria-hidden', 'true');

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 1000);
    scene.add(new THREE.AmbientLight(0xffffff, 1.5));
    const light = new THREE.DirectionalLight(0xffffff, 2.5);
    light.position.set(5, 10, 7);
    scene.add(light);
    const fill = new THREE.DirectionalLight(0xc4e5ff, 1);
    fill.position.set(-5, 3, 4);
    scene.add(fill);

    const model = gltf.scene;
    // The file also contains an unposed copy of the mesh. Keep the armature
    // whose Mixamo bones are addressed by the supplied signing poses.
    for (const child of [...model.children]) {
        let signingRig = false;
        child.traverse(object => { if (object.isBone && object.name.startsWith('mixamorig')) signingRig = true; });
        if (!signingRig) model.remove(child);
    }
    model.rotation.y = -Math.PI / 2;
    scene.add(model);
    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model);
    const center = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    model.position.sub(center);
    const height = Math.max(size.y, 0.01);
    const distance = Math.max(height * 1.65, size.x * 2, size.z * 2);
    camera.near = height / 1000;
    camera.far = distance * 20;
    camera.position.set(0, height * 0.15, distance);
    camera.lookAt(0, height * 0.12, 0);
    camera.updateProjectionMatrix();
    const rig = new RigController(model, { smoothSpeed: 10 });
    if (!Object.keys(rig.bones).some(name => name.startsWith('mixamorig'))) {
        renderer.dispose();
        throw new Error('The avatar signing bones could not be found.');
    }
    return { renderer, scene, camera, rig };
}

async function showViewer() {
    const target = stage;
    if (!target?.isConnected) return;
    const message = target.querySelector('.tr-stage-ph p');
    target.querySelector('.avatar-retry')?.remove();
    if (message && !viewer) message.textContent = 'Loading signing avatar…';
    try {
        if (!viewer) {
            loading ||= createViewer();
            viewer = await loading;
        }
        if (stage !== target || !target.isConnected) return;
        target.prepend(viewer.renderer.domElement);
        target.classList.add('has-model');
        setPose(letter);
        resize();
        if (!frame) frame = requestAnimationFrame(render);
    } catch (error) {
        loading = null;
        console.error('Signing avatar could not be loaded', error);
        if (stage !== target || !target.isConnected) return;
        if (message) message.textContent = 'The signing avatar could not be loaded.';
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'avatar-retry';
        retry.textContent = 'Try again';
        retry.addEventListener('click', showViewer, { once: true });
        target.appendChild(retry);
    }
}

function mount(target) {
    if (!target || target === stage) return;
    resizeObserver?.disconnect();
    visibilityObserver?.disconnect();
    stage = target;
    letter = '';
    visible = false;
    lastTime = 0;
    if ('ResizeObserver' in window) {
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(stage);
    }
    if ('IntersectionObserver' in window) {
        visibilityObserver = new IntersectionObserver(entries => {
            visible = entries[entries.length - 1].isIntersecting;
            if (visible) showViewer();
        }, { rootMargin: '200px' });
        visibilityObserver.observe(stage);
    } else {
        visible = true;
        showViewer();
    }
}

document.addEventListener('jalin:stage-ready', event => mount(event.detail.stage));
document.addEventListener('jalin:dictionary-pose', event => {
    if (event.detail.stage !== stage) mount(event.detail.stage);
    setPose(event.detail.letter);
});
document.addEventListener('jalin:sign', event => setPose(event.detail.letter));
document.addEventListener('jalin:sign-stop', () => setPose(''));
document.addEventListener('jalin:sign-end', () => setPose(''));
mount(document.getElementById('modelStage'));
const dictionaryStage = document.getElementById('dictionaryStage');
if (dictionaryStage) { mount(dictionaryStage); setPose(dictionaryStage.dataset.letter); }
