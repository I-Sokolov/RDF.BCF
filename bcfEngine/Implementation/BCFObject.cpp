#include "pch.h"
#include "BCFObject.h"
#include "Project.h"
#include "Topic.h"
#include "Comment.h"
#include "XMLPoint.h"
#include "FileSystem.h"

#ifdef _DEBUG
std::set<BCFObject*> BCFObject::gAllocatedObjects;
#endif

BCFObject::BCFObject(Project& project, ListOfBCFObjects* parentList) 
    : m_project(project)
    , m_parentList(parentList) 
{ 
#ifdef _DEBUG
    gAllocatedObjects.insert(this);
#endif
}

BCFObject::~BCFObject() 
{ 
#ifdef _DEBUG
    gAllocatedObjects.erase(this);
#endif
}

/// <summary>
/// 
/// </summary>
std::string BCFObject::GetCurrentTime()
{
    auto now = std::chrono::system_clock::now();
    time_t now_time = std::chrono::system_clock::to_time_t(now);
    return TimeToStr(now_time);
}

/// <summary>
/// 
/// </summary>
std::string BCFObject::TimeToStr(time_t tm_)
{
    std::tm tm = *std::gmtime(&tm_);

    std::ostringstream oss;
    oss << std::put_time(&tm, "%FT%T") << std::setfill('0') << std::put_time(&tm, "%z");

    auto str = oss.str();

    str.insert(str.size() - 2, 1, ':');

    return str;
}

/// <summary>
/// 
/// </summary>
Log& BCFObject::Log_()
{
    return m_project.Log_();
}

/// <summary>
/// 
/// </summary>
bool BCFObject::SetPropertyString(const char* val, std::string& prop)
{
    if (!val)
        val = "";

    if (0!=strcmp(val, prop.c_str())) {
        prop.assign(val);
        return MarkModified();
    }
    return true;
}

/// <summary>
/// 
/// </summary>
bool BCFObject::SetPropertyInt(int val, std::string& prop)
{
    char sz[80];
    sprintf(sz, "%d", val);
    return SetPropertyString(sz, prop);
}

/// <summary>
/// 
/// </summary>
bool BCFObject::SetPropertyReal(double val, std::string& prop)
{
    char sz[80];
    sprintf(sz, "%g", val);
    return SetPropertyString(sz, prop);
}

/// <summary>
/// 
/// </summary>
bool BCFObject::SetPropertyBool(bool val, std::string& prop) 
{
    std::string sval(val ? "true" : "false");
    return SetPropertyString(sval.c_str(), prop); 
}

/// <summary>
/// 
/// </summary>
bool BCFObject::SetEditorAndDate(std::string& author, std::string& date)
{
    const char* user = Project_().GetAuthor();
    if (!*user) {
        Project_().Log_().add(Log::Level::error, "Author is not set");
        return false;
    }

    if (!Project_().GetExtensions_().CheckElement(BCFUsers, user)) {
        return false;
    }

    author.assign(user);
    date.assign(GetCurrentDate());

    return true;
}

/// <summary>
/// 
/// </summary>
std::string BCFObject::AbsolutePath(const std::string& relativePath, const std::string& folder)
{
    if (!relativePath.empty()) {

        std::string filePath(folder);
        FileSystem::AddPath(filePath, relativePath.c_str());
        if (FileSystem::Exists(filePath.c_str())) {
            return filePath;
        }

        //try to find in current folder (buildingSMART\BCF-XML\Test Cases\v2.0\Visualization\Bitmap\Bitmap.bcfzip)
        auto fileName = FileSystem::GetFileName(relativePath.c_str(), Log_());
        filePath.assign(folder);
        FileSystem::AddPath(filePath, fileName.c_str());
        if (FileSystem::Exists(filePath.c_str())) {
            return filePath;
        }

        Log_().add(Log::Level::error, "File read", "File does not exist: %s", filePath.c_str());
        throw std::runtime_error("Failed to read viewpoint");
    }
    return "";
}


/// <summary>
/// 
/// </summary>
std::string BCFObject::CopyToRelative(const std::string& absolutePath, const std::string& folder, const char* relativePath)
{
    if (absolutePath.empty())
        return "";

    auto filename = FileSystem::GetFileName(absolutePath.c_str(), Log_());
    if (!filename.empty()) {

        std::string target(folder);
        if (relativePath && *relativePath) {
            FileSystem::AddPath(target, relativePath);
        }

        FileSystem::AddPath(target, filename.c_str());

        if (FileSystem::Exists(target.c_str())
            || FileSystem::CopyFile(absolutePath.c_str(), target.c_str(), Log_())
            ) {

            std::string ret;
            if (relativePath && *relativePath) {
                ret.assign(relativePath);
            }
            FileSystem::AddPath(ret, filename.c_str());

            return ret;
        }
    }
    throw std::runtime_error("Failed to copy internal file to BCF package");
}

/// <summary>
/// 
/// </summary>
bool BCFObject::IsDateTimeValid (const char* str, const char* propName)
{
    std::regex dateReg(R"(^(\d{4}-\d{2}-\d{2})(T(\d{2}:\d{2}:\d{2})(\.\d+)?(Z|[\+\-]\d{2}:\d{2})?)?$)");

    if (std::regex_match(str, dateReg)) {
        return true;
    }

    Log_().add(Log::Level::error, "Invalid value", "'%s' is not correct ISO 8601 date-time and can not be used as %s", str, propName);
    return false;
}

/// <summary>
/// 
/// </summary>
bool BCFObject::IsIfcGuidValid(const char* str, const char* propName)
{
    std::regex pattern("[0-9A-Za-z_$]{22}");
   
    if (std::regex_match(str, pattern)) {
        return true;
    }

    Log_().add(Log::Level::error, "Invalid value", "'%s' is not correct IfcGuid and can not be used as %s", str, propName);
    return false;
}

/// <summary>
/// 
/// </summary>
bool BCFObject::IsFilePathValid(const char* str, const char* propName)
{
    if (IsURL(str)) {
        return true;
    }
    if (FileSystem::Exists(str)) {
        return true;
    }

    Log_().add(Log::Level::error, "Invalid value", "'%s' is not existing file and can not be used as %s", str, propName);
    return false;
}

//color "[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?"

/// <summary>
/// 
/// </summary>
bool BCFObject::IsURL(const char* path)
{
    if (!path) {
        return false;
    }

    std::string data(path, 6);
    std::transform(data.begin(), data.end(), data.begin(), [](unsigned char c) { return std::tolower(c); });

    return data == "https:" || data == "http:/" || data == "ftp://";
}

/// <summary>
/// 
/// </summary>
bool BCFObject::RemoveImpl()
{
    if (m_parentList) {
        return m_parentList->Remove(this);
    }
    else {
        assert(false);
        return true;
    }
}

bool BCFObject::MarkModified()
{
    bool ok = true;

    if (!Project_().IsReading()) {

        Project_().SetModified();

        if (auto topic = Topic_()) {
            ok = topic->SetEditorAndDate() && ok;
        }

        if (auto comment = Comment_()) {
            ok = comment->SetEditorAndDate() && ok;
        }
    }
    return ok;
}
