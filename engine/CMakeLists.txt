cmake_minimum_required(VERSION 3.20)
project(designElectronics VERSION 0.2.1 LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

# SDL3 + SDL3_ttf: vendored for WebAssembly (Emscripten) or when DE_VENDOR_SDL=ON
option(DE_VENDOR_SDL "Build SDL3/SDL3_ttf from external/ sources" OFF)
if(DE_VENDOR_SDL OR EMSCRIPTEN)
  set(SDL_SHARED OFF CACHE BOOL "" FORCE)
  set(SDL_STATIC ON CACHE BOOL "" FORCE)
  add_subdirectory(external/SDL EXCLUDE_FROM_ALL)
  set(SDLTTF_VENDORED ON CACHE BOOL "" FORCE)
  set(BUILD_SHARED_LIBS OFF)
  add_subdirectory(external/SDL_ttf EXCLUDE_FROM_ALL)
else()
  find_package(SDL3 REQUIRED CONFIG)
  find_package(SDL3_ttf REQUIRED CONFIG)
endif()

set(DE_SOURCES
  src/main.cpp
  src/app.cpp
  src/canvas.cpp
  src/panels.cpp
  src/ui.cpp
  src/gfx.cpp
  src/json.cpp
  src/partlib.cpp
  src/catalog.cpp
  src/packages.cpp
  src/doc.cpp
  src/router.cpp
  src/tidy.cpp
  src/drc.cpp
  src/sim.cpp
  src/arduino.cpp
  src/export.cpp
  src/examples.cpp
  src/mcp.cpp
  src/logo.cpp
  src/history.cpp
  src/app_history.cpp
  src/panels_layers.cpp
  src/web.cpp
  src/code_editor.cpp
  src/panels_code.cpp
  src/upload.cpp
  src/video.cpp
  src/panels_video.cpp
  src/codec_h264.c
  src/codec_mp4.c
  src/net.cpp
  src/agent.cpp
  src/panels_ai.cpp
  src/partdata.cpp
)

# Parts library data (parts/*.txt), compiled in.
file(GLOB DE_PART_DATA CONFIGURE_DEPENDS ${CMAKE_CURRENT_SOURCE_DIR}/parts/*.txt)
list(SORT DE_PART_DATA)
set(DE_PART_BLOB ${CMAKE_CURRENT_BINARY_DIR}/partdata_blob.c)
add_custom_command(
  OUTPUT ${DE_PART_BLOB}
  COMMAND ${CMAKE_COMMAND} "-DOUT=${DE_PART_BLOB}" "-DIN=${DE_PART_DATA}" -P ${CMAKE_CURRENT_SOURCE_DIR}/cmake/embed_parts.cmake
  DEPENDS ${DE_PART_DATA} ${CMAKE_CURRENT_SOURCE_DIR}/cmake/embed_parts.cmake
  COMMENT "Embedding parts library"
  VERBATIM)
list(APPEND DE_SOURCES ${DE_PART_BLOB})

add_executable(designElectronics ${DE_SOURCES})
target_include_directories(designElectronics PRIVATE src)
target_link_libraries(designElectronics PRIVATE SDL3_ttf::SDL3_ttf SDL3::SDL3)

if(MSVC)
  target_compile_options(designElectronics PRIVATE /W3 /utf-8 /D_USE_MATH_DEFINES)
else()
  target_compile_options(designElectronics PRIVATE -Wall -Wextra -Wno-unused-parameter)
endif()

set(DE_FONTS
  ${CMAKE_SOURCE_DIR}/../assets/fonts/Lato-Regular.ttf
  ${CMAKE_SOURCE_DIR}/../assets/fonts/SourceCodePro-Regular.ttf
  ${CMAKE_SOURCE_DIR}/../assets/fonts/OFL.txt)

if(EMSCRIPTEN)
  # Web build: designElectronics.js/.wasm/.data, started by web/public/wasm/app.
  # INVOKE_RUN=0: the page writes the design into the virtual FS first, then calls callMain(args).
  target_link_options(designElectronics PRIVATE
    -sALLOW_MEMORY_GROWTH=1 -sFORCE_FILESYSTEM=1 -sINVOKE_RUN=0 -sEXIT_RUNTIME=0
    "-sEXPORTED_RUNTIME_METHODS=['FS','ccall','cwrap','UTF8ToString','callMain']"
    "-sEXPORTED_FUNCTIONS=['_main','_de_web_opened','_de_web_get_design','_de_web_load_json','_free']"
    "--preload-file=${CMAKE_SOURCE_DIR}/../assets/fonts@/assets/fonts")
else()
  add_custom_command(TARGET designElectronics POST_BUILD
    COMMAND ${CMAKE_COMMAND} -E make_directory $<TARGET_FILE_DIR:designElectronics>/assets/fonts
    COMMAND ${CMAKE_COMMAND} -E copy ${DE_FONTS} $<TARGET_FILE_DIR:designElectronics>/assets/fonts/)
endif()
