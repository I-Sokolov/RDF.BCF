//This is example of usage BCF engine in TypeScript.
//  ExampleRawBCF for raw API usage
//  ExampleBCFWrapper for usage of string convince API
//
//See BCFModule.ts and BCFModuleWrapper.ts for API definitions
//
//ensure you did npm install--save - dev typescript
//
// 

import { readFile, writeFile, readdir } from "fs/promises";
import { BCFModuleWrapper } from "./BCFModuleWrapper.js";

//const BCF_FILE_PATH = "W:\\DevArea\\buildingSMART\\BCF-XML\\Test Cases\\v3.0\\Visualization\\Orthogonal camera\\orthogonal camera.bcf";
const BCF_FILE_PATH = "W:\\buildingSMART\\BCF-XML\\Test Cases\\v3.0\\Markup\\Document reference internal\\Document reference internal.bcf";
const BCF_FILE_PATH_SAVE = "W:\\WriteTest.bcf";
const JAPANISE_TEST = "こんにちは、田中さん。>\"'<&";   // \u3053\u3093\u306B\u3061\u306F\u3001\u7530\u4E2D\u3055\u3093\u3002

function ASSERT(condition: boolean, message: string = "unexpected result") {
    if (!condition) {
        throw new Error("Assertion failed: " + message);
    }
}

// Dynamically import the Emscripten JS module
async function LoadBCFModule(): Promise<BCFModule> {
    const initBcfEngine: any = (await import("../emscripten/RDF.BCF.js")).default;
    const Module: BCFModule = await initBcfEngine();
    console.log("BCF module initialized:", Module);
    return Module;
}

function mkdirRecursive(module: BCFModule, path: string) {
    const parts = path.split('/').filter(p => p);
    let currentPath = '';

    for (let i = 0; i < parts.length - 1; i++) {
        const part = parts[i];
        currentPath += '/' + part;
        try {
            module.FS.mkdir(currentPath);
        } catch (e: any) {
            if (e.code !== 'EEXIST') throw e;
        }
    }
}

// Load BCF file into Emscripten FS
async function LoadFileToEMS(module: BCFModule, filePath: string, targetPath: string = filePath) {

    const fileContent = await readFile(filePath);
    const fileData = new Uint8Array(await fileContent);

    mkdirRecursive(module, targetPath);

    module.FS.writeFile(targetPath, fileData);
    console.log(`File ${filePath} loaded into Emscripten FS as ${targetPath}`);
}

async function DownloadFileFromEMS(module: BCFModule, filePath: string) {
    const fileData = module.FS.readFile(filePath);
    await writeFile(filePath, fileData);
    console.log(`File ${filePath} downloaded from Emscripten FS`);
}

function PrintFile(module: BCFModule, filePath: string) {
    const fileData = module.FS.readFile(filePath);
    const text = new TextDecoder("utf-8").decode(fileData);
    console.log("-------------------------------------------------------");
    console.log(text);
    console.log("-------------------------------------------------------");
}

//
//
async function ExampleRawBCF() {

    console.log("ExampleRawBCF");

    const Module = await LoadBCFModule();

    // Create a new BCF project
    const bcfData = Module._bcfProjectCreate(0);
    ASSERT(bcfData !== 0, "Failed to create BCF project");
    console.log("BCF data pointer:", bcfData);

    //
    await LoadFileToEMS(Module, BCF_FILE_PATH);

    // Allocate memory for file path
    const pathPtr = Module._malloc(BCF_FILE_PATH.length + 1);
    Module.stringToUTF8(BCF_FILE_PATH, pathPtr, BCF_FILE_PATH.length + 1);

    // Call the C function
    let ok = Module._bcfFileRead(bcfData, pathPtr, true);
    ASSERT(ok, "Failed to read BCF file");
    console.log("File loaded:", ok);

    // Get project ID
    const idPtr = Module._bcfProjectIdGet(bcfData);
    const idStr = Module.UTF8ToString(idPtr);
    console.log("Project ID:", idStr);

    // Close project
    ok = Module._bcfProjectDelete(bcfData);
    ASSERT(ok, "Failed to delete BCF project");
    console.log("BCF data cleaned: ", ok);

    // Free memory
    Module._free(pathPtr);
    console.log("exit ExampleRawBCF");
}

//
//
async function TestReadBCF(filePath: string) {

    console.log("Test file: ", filePath);

    // Dynamically import the Emscripten JS module
    const Module = await LoadBCFModule();
    const bcf = new BCFModuleWrapper(Module);

    // Use
    const bcfData = bcf.bcfProjectCreate();
    ASSERT(bcfData !== 0, "Failed to create BCF project");

    // Load BCF file into Emscripten FS
    await LoadFileToEMS(Module, filePath);

    console.log("Reading: ", filePath);
    let ok = bcf.bcfFileRead(bcfData, filePath, true);
    ASSERT(ok, "Failed to read BCF file");

    console.log("Writing: ", BCF_FILE_PATH_SAVE);
    ok = bcf.bcfFileWrite(bcfData, BCF_FILE_PATH_SAVE, 30);
    ASSERT(ok, "Failed to write BCF file");

    await DownloadFileFromEMS(Module, BCF_FILE_PATH_SAVE);

    ok = bcf.bcfProjectDelete(bcfData);
    ASSERT(ok, "Failed to delete BCF project");

    console.log("Test finished for ", filePath);
}

//
//
async function ReadTestCases(folder: string) {

        const entries = await readdir(folder, { withFileTypes: true });
        
        for (const entry of entries) {
            const fullPath = `${folder}\\${entry.name}`;
            
            if (entry.isDirectory()) {
                if (entry.name != "unzipped") {
                    await ReadTestCases(fullPath);
                }
            } else if (entry.isFile()) {
                if (entry.name.toLowerCase().endsWith('.bcf') || entry.name.toLowerCase().endsWith('.bcfzip')) {
                    await TestReadBCF(fullPath);
                }
            }
        }
}


//
//
function CheckBCFProject(module: BCFModule, bcf: BCFModuleWrapper, project: number, topicGuid: string, viewPointGiud: string)
{
    let topicInd = 0;
    let topic = 0;
    while (topic = bcf.bcfTopicGetAt(project, topicInd)) {

        const guid = bcf.bcfTopicGetGuid(topic);
        const type = bcf.bcfTopicGetTopicType(topic);
        const title = bcf.bcfTopicGetTitle(topic);
        const status = bcf.bcfTopicGetTopicStatus(topic);

        console.log(`Topic ${topicInd}: guid=${guid}, type=${type}, title=${title}, status=${status}`);

        ASSERT(guid === topicGuid);
        ASSERT(type == "MyTopic " + JAPANISE_TEST);
        ASSERT(title === "MyTopicTitle " + JAPANISE_TEST);
        ASSERT(status == "MyTopicStatus" + JAPANISE_TEST); 

        const vp = bcf.bcfViewPointGetAt(topic, 0);
        const vpGuid = bcf.bcfViewPointGetGuid(vp);
        ASSERT(vpGuid === viewPointGiud);

        const snapshot = bcf.bcfViewPointGetSnapshot(vp);
        const snapShotFileData = module.FS.readFile(snapshot);
        ASSERT(snapShotFileData.length > 0);

        topicInd++;
    }
    ASSERT(topicInd == 1);
}

//
//
function CheckBCFFile(module: BCFModule, bcf: BCFModuleWrapper, filePath: string, topicGuid: string, viewPointGiud: string) {

    const project = bcf.bcfProjectCreate();

    let ok = bcf.bcfFileRead(project, filePath);
    ASSERT(ok, "Failed to read BCF file");
    console.log("Read BCF file: ", filePath, " result ", ok);

    CheckBCFProject(module, bcf, project, topicGuid, viewPointGiud);

    ok = bcf.bcfProjectDelete(project);
    ASSERT(ok, "Failed to delete BCF project");
    console.log("Close BCF: ", ok);
}

//
//
async function TopicWithSnapshot()
{
    console.log("Topic With Snapshot Example");

    // Dynamically import the Emscripten JS module
    const Module = await LoadBCFModule();
    const bcf = new BCFModuleWrapper(Module);

    // 
    const bcfData = bcf.bcfProjectCreate("MyProject");
    ASSERT(bcfData !== 0, "Failed to create BCF project");
    console.log("BCF data pointer:", bcfData);

    bcf.bcfSetOptions(bcfData, "user@company.org", true);

    //
    const topic = bcf.bcfTopicAdd(bcfData, "MyTopic " + JAPANISE_TEST, "MyTopicTitle " + JAPANISE_TEST, "MyTopicStatus" + JAPANISE_TEST);
    const topicGuid = bcf.bcfTopicGetGuid(topic);
    console.log("Added topic guid:", topicGuid);
    
    const viewpoint = bcf.bcfViewPointAdd(topic);
    const viewPointGuid = bcf.bcfViewPointGetGuid(viewpoint);
    console.log("Added viewpoint guid:", viewPointGuid);

    //add snapshot
    const snapshotFile = "/MyTest/test/Architectural.png";
    await LoadFileToEMS(Module, "../TestCases/Architectural.png", snapshotFile);

    let ok = bcf.bcfViewPointSetSnapshot(viewpoint, snapshotFile);
    console.log("Set snapshot:", ok);

    //add required viewpoint properties
    bcf.bcfViewPointSetCameraViewPoint(viewpoint, { x: 10, y: 10, z: 10 });
    bcf.bcfViewPointSetCameraDirection(viewpoint, { x: 1, y: 0, z: 0 });
    bcf.bcfViewPointSetCameraUpVector(viewpoint, { x: 0, y: 1, z: 0 });
    bcf.bcfViewPointSetAspectRatio(viewpoint, 0.45);
    bcf.bcfViewPointSetFieldOfView(viewpoint, 33);

    //
    CheckBCFProject(Module, bcf, bcfData, topicGuid, viewPointGuid);

    //
    const filePath = "..\\output\\TopicWithSnapshotExample.bcf";
    ok = bcf.bcfFileWrite(bcfData, filePath, 30);
    console.log("Write file:", ok);

    if (ok) {
        await DownloadFileFromEMS(Module, filePath);
    }
    
    ok = bcf.bcfProjectDelete(bcfData);
    console.log("Cleanup:", ok);

    console.log("Exit Topic With Snapshot Example");

    //
    //Test read
    CheckBCFFile(Module, bcf, filePath, topicGuid, viewPointGuid);
}

//
//
async function ViewPointWithoutCamera()
{
    console.log("BCF 2.1 allows viewpoint without camera, but BCF 3.0 does not allow it.");

    // Dynamically import the Emscripten JS module
    const Module = await LoadBCFModule();
    const bcf = new BCFModuleWrapper(Module);

    // 
    const bcfData = bcf.bcfProjectCreate("MyProject");
    ASSERT(bcfData !== 0, "Failed to create BCF project");

    bcf.bcfSetOptions(bcfData, "user@company.org", true);

    const topic = bcf.bcfTopicAdd(bcfData, "Type", "Title", "New");

    //
    // 
    const vp = bcf.bcfViewPointAdd(topic);

    let ok = bcf.bcfFileWrite(bcfData, "TestCommentsVP3.bcf", 21);
    ASSERT(ok);

    ok = bcf.bcfFileWrite(bcfData, "TestCommentsVP3.bcf", 30);
    ASSERT(!ok);

    const err = bcf.bcfGetErrors(bcfData, true);
    ASSERT(err.includes("Missed property"));
    ASSERT(err.includes("CameraType"));

    bcf.bcfProjectDelete(bcfData);
}

//
//
async function TopicWithoutTypeAndStatus()
{
    console.log("BCF 2.1 allows topic without TopicType and TopicStatus, but BCF 3.0 does not allow it.");

    const Module = await LoadBCFModule();
    const bcf = new BCFModuleWrapper(Module);

    const bcfData = bcf.bcfProjectCreate("MyProject");
    ASSERT(bcfData !== 0, "Failed to create BCF project");

    bcf.bcfSetOptions(bcfData, "user@company.org", true);

    const topic = bcf.bcfTopicAdd(bcfData, null as any, "Title", null as any);
    ASSERT(topic !== 0, "Failed to add topic");

    const filePath = "TestTopicWithoutTypeStatus.bcf";

    let ok = bcf.bcfFileWrite(bcfData, filePath, 21);
    ASSERT(ok, "BCF 2.1 should accept topic without TopicType and TopicStatus: " + bcf.bcfGetErrors(bcfData, true));

    ok = bcf.bcfFileWrite(bcfData, filePath, 30);
    ASSERT(!ok);

    const err = bcf.bcfGetErrors(bcfData, true);
    ASSERT(err.includes("Missed property"));
    ASSERT(err.includes("TopicType"));
    ASSERT(err.includes("TopicStatus"));

    bcf.bcfProjectDelete(bcfData);
}

//
//
async function EmptyDocumentFilename()
{
    console.log("BCF 3.0 document with empty Filename: must not abort.");

    const Module = await LoadBCFModule();
    const bcf = new BCFModuleWrapper(Module);

    const testFile = "EmptyDocumentFilename.bcf";
    await LoadFileToEMS(Module, "../TestCases/EmptyDocumentFilename.bcf", testFile);

    //
    let bcfData = bcf.bcfProjectCreate("MyProject");
    ASSERT(bcfData !== 0, "Failed to create BCF project");

    let ok = bcf.bcfFileRead(bcfData, testFile, false);
    ASSERT(ok, "Failed to read BCF file");
    // validation does not occur on file read

    // but on write or on request of the document
    ok = bcf.bcfFileWrite(bcfData, "WriteEmptyDoc.bcf", 30);
    ASSERT(!ok);
    let err = bcf.bcfGetErrors(bcfData, true);
    ASSERT(err.includes("Invalid document name"));

    let topic = bcf.bcfTopicGetAt(bcfData, 0);
    let docRef = bcf.bcfDocumentReferenceGetAt(topic, 0);
    let path = bcf.bcfDocumentReferenceGetFilePath(docRef);
    ASSERT(path.length==0);

    err = bcf.bcfGetErrors(bcfData, true);
    ASSERT(err.includes("Invalid document name"));

    bcf.bcfProjectDelete(bcfData);

    // Test autofix
    bcfData = bcf.bcfProjectCreate("MyProject");
    ASSERT(bcfData !== 0, "Failed to create BCF project");

    ok = bcf.bcfFileRead(bcfData, testFile, true);
    ASSERT(ok, "Failed to read BCF file with autofix");

    ok = bcf.bcfFileWrite(bcfData, "WriteEmptyDocFixed.bcf", 30);
    ASSERT(ok, "Write after autofix failed: " + bcf.bcfGetErrors(bcfData, true));

    topic = bcf.bcfTopicGetAt(bcfData, 0);
    docRef = bcf.bcfDocumentReferenceGetAt(topic, 0);
    path = bcf.bcfDocumentReferenceGetFilePath(docRef);
    ASSERT(path.endsWith("_"));

    bcf.bcfProjectDelete(bcfData);
}

//
//
async function ViewPointWithoutVisibility()
{
    console.log("Viewpoint without Visibility must be distinguishable and must not get Visibility on write.");

    const Module = await LoadBCFModule();
    const bcf = new BCFModuleWrapper(Module);

    let bcfData = bcf.bcfProjectCreate("MyProject");
    bcf.bcfSetOptions(bcfData, "user@company.org", true);

    const topic = bcf.bcfTopicAdd(bcfData, "Type", "Title", "New");
    let vp = bcf.bcfViewPointAdd(topic);
    ASSERT(!bcf.bcfViewPointHasVisibilityDefinition(vp));

    const filePath = "TestNoVisibility.bcf";
    let ok = bcf.bcfFileWrite(bcfData, filePath, 21);
    ASSERT(ok, bcf.bcfGetErrors(bcfData, true));
    bcf.bcfProjectDelete(bcfData);

    bcfData = bcf.bcfProjectCreate("MyProject");

    ok = bcf.bcfFileRead(bcfData, filePath);
    bcf.bcfSetOptions(bcfData, "user@company.org", true);

    ASSERT(ok, bcf.bcfGetErrors(bcfData, true));
    vp = bcf.bcfViewPointGetAt(bcf.bcfTopicGetAt(bcfData, 0), 0);
    ASSERT(!bcf.bcfViewPointHasVisibilityDefinition(vp));
    ASSERT(!bcf.bcfViewPointGetDefaultVisibility(vp));

    ok = bcf.bcfViewPointSetDefaultVisibility(vp, false);
    ASSERT(ok);
    ASSERT(bcf.bcfViewPointHasVisibilityDefinition(vp));

    bcf.bcfProjectDelete(bcfData);
}

//
//
function CheckValue(val: number, expected: number)
{
    ASSERT(Number.isNaN(expected) ? Number.isNaN(val) : val === expected, "Unexpected value " + val + ", expected " + expected);
}

function CheckPoint(pt: { x: number, y: number, z: number } | undefined, x: number, y: number, z: number)
{
    ASSERT(pt !== undefined, "Point is not available");
    CheckValue(pt!.x, x);
    CheckValue(pt!.y, y);
    CheckValue(pt!.z, z);
}

//
//
async function TestCameraValuesNaN()
{
    console.log("Missing camera values are NaN; autofix replaces them with defaults.");

    const Module = await LoadBCFModule();
    const bcf = new BCFModuleWrapper(Module);

    const testFile = "CameraValuesNaN.bcf";
    await LoadFileToEMS(Module, "../TestCases/CameraValuesNaN.bcf", testFile);

    const NaN_ = Number.NaN;

    // missing values are NaN
    let bcfData = bcf.bcfProjectCreate("MyProject");
    ASSERT(bcfData !== 0, "Failed to create BCF project");

    let ok = bcf.bcfFileRead(bcfData, testFile, false);
    ASSERT(ok, "Failed to read BCF file: " + bcf.bcfGetErrors(bcfData, true));

    let topic = bcf.bcfTopicGetAt(bcfData, 0);
    let persp = bcf.bcfCommentGetViewPoint(bcf.bcfCommentGetAt(topic, 0));
    let ortho = bcf.bcfCommentGetViewPoint(bcf.bcfCommentGetAt(topic, 1));
    ASSERT(persp !== 0 && ortho !== 0);

    ASSERT(bcf.bcfViewPointGetCameraType(persp) === 0);
    CheckPoint(bcf.bcfViewPointGetCameraViewPoint(persp), NaN_, 24.2818, -30.6977);
    CheckPoint(bcf.bcfViewPointGetCameraDirection(persp), -0.117764, NaN_, 0.763199);
    CheckPoint(bcf.bcfViewPointGetCameraUpVector(persp), 0.42561, 0.662089, NaN_);
    CheckValue(bcf.bcfViewPointGetFieldOfView(persp), NaN_);
    CheckValue(bcf.bcfViewPointGetViewToWorldScale(persp), NaN_);
    CheckValue(bcf.bcfViewPointGetAspectRatio(persp), NaN_);

    ASSERT(bcf.bcfViewPointGetCameraType(ortho) === 1);
    CheckPoint(bcf.bcfViewPointGetCameraViewPoint(ortho), -21.7765, 33.8978, NaN_);
    CheckPoint(bcf.bcfViewPointGetCameraDirection(ortho), NaN_, -0.836042, -0.31919);
    CheckPoint(bcf.bcfViewPointGetCameraUpVector(ortho), 0.262611, NaN_, -0.846388);
    CheckValue(bcf.bcfViewPointGetFieldOfView(ortho), NaN_);
    CheckValue(bcf.bcfViewPointGetViewToWorldScale(ortho), NaN_);
    CheckValue(bcf.bcfViewPointGetAspectRatio(ortho), NaN_);

    ok = bcf.bcfFileWrite(bcfData, "WriteCameraValuesNotFixed.bcf", 30);
    ASSERT(!ok);

    const msg = bcf.bcfGetErrors(bcfData, true);
    ASSERT(msg.includes("Missed property or wrong value"));
    ASSERT(msg.includes("CameraViewPoint"));
    ASSERT(msg.includes("CameraDirection"));
    ASSERT(msg.includes("CameraUpVector"));
    ASSERT(msg.includes("AspectRatio"));
    ASSERT(msg.includes("ViewToWorldScale"));

    bcf.bcfProjectDelete(bcfData);

    // autofix replaces missing values with defaults
    bcfData = bcf.bcfProjectCreate("MyProject");
    ok = bcf.bcfFileRead(bcfData, testFile, true);
    ASSERT(ok, "Failed to read BCF file with autofix: " + bcf.bcfGetErrors(bcfData, true));

    topic = bcf.bcfTopicGetAt(bcfData, 0);
    persp = bcf.bcfCommentGetViewPoint(bcf.bcfCommentGetAt(topic, 0));
    ortho = bcf.bcfCommentGetViewPoint(bcf.bcfCommentGetAt(topic, 1));
    ASSERT(persp !== 0 && ortho !== 0);

    CheckPoint(bcf.bcfViewPointGetCameraViewPoint(persp), 0, 0, 0);
    CheckPoint(bcf.bcfViewPointGetCameraDirection(persp), 1, 0, 0);
    CheckPoint(bcf.bcfViewPointGetCameraUpVector(persp), 0, 0, 1);
    CheckValue(bcf.bcfViewPointGetFieldOfView(persp), 60);
    CheckValue(bcf.bcfViewPointGetAspectRatio(persp), 1);

    CheckPoint(bcf.bcfViewPointGetCameraViewPoint(ortho), 0, 0, 0);
    CheckPoint(bcf.bcfViewPointGetCameraDirection(ortho), 1, 0, 0);
    CheckPoint(bcf.bcfViewPointGetCameraUpVector(ortho), 0, 0, 1);
    CheckValue(bcf.bcfViewPointGetViewToWorldScale(ortho), 1);
    CheckValue(bcf.bcfViewPointGetAspectRatio(ortho), 1);

    ok = bcf.bcfFileWrite(bcfData, "WriteCameraValuesFixed.bcf", 30);
    ASSERT(ok, "Write after autofix failed: " + bcf.bcfGetErrors(bcfData, true));

    bcf.bcfProjectDelete(bcfData);
}

//
//
async function main() {

    await TopicWithoutTypeAndStatus();

    await EmptyDocumentFilename();

    await ViewPointWithoutVisibility();

    await TestCameraValuesNaN();

    await ExampleRawBCF();

    await TopicWithSnapshot();

    await ViewPointWithoutCamera();

    await ReadTestCases("W:\\buildingSMART\\BCF-XML\\Test Cases");

    console.log("--- TESTS FINISHED OK! ---");
}

main().catch(console.error);
