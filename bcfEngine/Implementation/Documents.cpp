#include "pch.h"
#include "Documents.h"
#include "GuidStr.h"
#include "FileSystem.h"
#include "Project.h"
#include "Topic.h"
#include "DocumentReference.h"


/// <summary>
/// 
/// </summary>
Documents::Documents(Project& project)
    : XMLFile (project, NULL)
    , m_Documents(project)
{
}


/// <summary>
/// 
/// </summary>
void Documents::ReadRoot(_xml::_element& elem, const std::string& folder)
{
    CHILDREN_START
        CHILD_GET_LIST(Documents, Document)
    CHILDREN_END
}

/// <summary>
/// 
/// </summary>
void Documents::Doc::Read(_xml::_element& elem, const std::string& folder)
{
    m_readFolder.assign(folder);

    ATTRS_START
        ATTR_GET(Guid)
    ATTRS_END(UnknownNames::NotAllowed);

    CHILDREN_START
        CHILD_GET_CONTENT(Filename)
    CHILDREN_END
}

/// <summary>
/// 
/// </summary>
void Documents::AfterRead(const std::string&)
{
}

/// <summary>
/// 
/// </summary>
bool Documents::Validate(bool fix)
{
    MarkUsedDocuments();

    bool valid = true;
    for (auto doc : m_Documents.Items()) {
        if (doc->used) {
            valid = doc->Validate(fix) && valid;
        }
    }
    return valid;
}

/// <summary>
/// 
/// </summary>
void Documents::WriteRootContent(_xml_writer& writer, const std::string& folder)
{
    Attributes attr;
    ElemTag listtag(writer, "Documents", attr);

    for (auto doc : m_Documents.Items()) {
        if (doc->used) {
            doc->Write(writer, folder, "Document");
        }
    }
}

/// <summary>
/// 
/// </summary>
bool Documents::PrepareToWrite(std::string& folder)
{
    bool ok = false;

    try {
        MarkUsedDocuments();

        for (auto doc : m_Documents.Items()) {
            if (doc->used) {
                doc->PrepareToWrite(folder);
            }
        }

        ok = true;
    }
    catch (std::exception& ex) {
        m_project.Log_().add(Log::Level::error, "Write file error", "Failed to prepare document. %s", ex.what());
    }

    return ok;
}

/// <summary>
/// 
/// </summary>
void Documents::MarkUsedDocuments()
{
    for (auto doc : m_Documents.Items()) {
        doc->used = false;
    }

    BCFTopic* topic = NULL;
    uint16_t ind = 0;
    while (NULL != (topic = Project_().GetTopic(ind++))) {        

        BCFDocumentReference* ref = NULL;
        uint16_t ind2 = 0;
        while (NULL != (ref = topic->GetDocumentReference(ind2++))) {

            auto docGuid = ref->GetDocumentGuid();
            if (*docGuid) {
                if (auto doc = m_Documents.FindByGuid(docGuid)) {
                    doc->used = true;
                }
            }
        }
    }
}


/// <summary>
/// 
/// </summary>
void Documents::Doc::Write(_xml_writer& writer, const std::string& folder, const char* tag)
{
    Attributes attr;
    ATTR_ADD(Guid);
    
    XMLFile::ElemTag _(writer, tag, attr);

    WRITE_CONTENT(Filename);
}

/// <summary>
/// 
/// </summary>
const char* Documents::GetFilePath(const char* guid)
{
    auto doc = m_Documents.FindByGuid(guid);
    
    if (doc) {
        return doc->GetFilePath(true);
    }
    else {
        Log_().add(Log::Level::error, "Invalid document guid", "%s", guid);
        return "";
    }
}

/// <summary>
/// 
/// </summary>
Documents::Doc::Doc(Documents& documents, ListOf<Doc>* list, const char* filePath)
    : BCFObject(documents.Project_(), list)
    , m_Guid(documents.Project_(), filePath ? "" : NULL)
    , used(true)
{
    if (filePath && *filePath) {
        m_filePath = filePath;
        m_Filename = FileSystem::GetFileName(filePath, Log_());
    }
}


/// <summary>
/// 
/// </summary>
void Documents::Doc::GetReadWritePath(std::string& path, bool createFolder)
{
    path.assign(m_readFolder);
    FileSystem::AddPath(path, "documents");

    if (createFolder) {
        if (!FileSystem::CreateDir(path.c_str(), Log_())) {
            throw std::runtime_error("Failed to create directory");
        }
    }

    FileSystem::AddPath(path, m_Guid.c_str());
}

/// <summary>
/// 
/// </summary>
const char* Documents::Doc::GetFilePath(bool create)
{
    if (create && m_filePath.empty()) {
        assert(!m_readFolder.empty());

        if (!FileSystem::IsValidFileName(m_Filename.c_str())) {
            Log_().add(Log::Level::error, "Invalid document name", "Invalid file name '%s' of document %s", m_Filename.c_str(), m_Guid.c_str());
            return "";
        }

        std::string src_path;
        GetReadWritePath(src_path, false);

        std::string dst_path(m_readFolder);

        FileSystem::AddPath(dst_path, "documents_");
        if (!FileSystem::CreateDir(dst_path.c_str(), Log_())) {
            return "";
        }

        FileSystem::AddPath(dst_path, m_Guid.c_str());
        if (!FileSystem::CreateDir(dst_path.c_str(), Log_())) {
            return "";
        }

        std::string validatedName;
        FileSystem::IsValidFileName(m_Filename.c_str(), &validatedName);

        FileSystem::AddPath(dst_path, validatedName.c_str());

        if (!FileSystem::MoveFile(src_path.c_str(), dst_path.c_str(), Log_())) {
            return "";
        }

        std::swap(m_filePath, dst_path);
    }

    return m_filePath.c_str();
}

/// <summary>
/// 
/// </summary>
void Documents::Doc::PrepareToWrite(const std::string& folder)
{
    std::string src_name(m_filePath);
    if (src_name.empty()) {
        GetReadWritePath(src_name, false);
    }

    m_filePath.clear();
    m_readFolder.assign(folder);

    std::string dst_name;
    GetReadWritePath(dst_name, true);

    if (!FileSystem::CopyFile(src_name.c_str(), dst_name.c_str(), Log_())) {
        throw std::runtime_error("Failed to copy file");
    }
}

/// <summary>
/// 
/// </summary>
bool Documents::Doc::Validate(bool fix)
{
    bool valid = true;

    if (!m_filePath.empty()) {   
        //added from a local file, name is taken from the file system
        //should we do validation here?
    }
    else {
        //added from a file in the BCF package, name is taken from the documents.xml

        //Filename is NonEmptyOrBlankString in BCF 3.0
        //but this implementation is strict and requires valid file name
        if (fix) {
            FileSystem::IsValidFileName(m_Filename.c_str(), &m_Filename);
        }

        if (!FileSystem::IsValidFileName(m_Filename.c_str())) {
            Log_().add(Log::Level::error, "Invalid document name", "Invalid file name '%s' of document %s", m_Filename.c_str(), m_Guid.c_str());
            valid = false;
        }
    }

    return valid;
}


/// <summary>
/// 
/// </summary>
const char* Documents::Add(const char* filePath)
{
    if (!filePath || !FileSystem::FileExists(filePath, Log_())) {
        Log_().add(Log::Level::error, "File does not exist", "%s", filePath ? filePath : "<null>");
        return "";
    }

    //search existing
    for (auto& doc : m_Documents.Items()) {
        auto docFilePath = doc->GetFilePath(false);
        if (docFilePath && *docFilePath) {
            if (0 == strcmp(filePath, docFilePath)) {
                return doc->GetGuid();
            }
        }
    }

    //add new
    auto doc = new Doc(*this, &m_Documents, filePath);
    m_Documents.Add(doc);

    return doc->GetGuid();
}

