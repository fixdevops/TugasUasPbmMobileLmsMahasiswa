const fs = require('fs');
const path = require('path');

const patches = [
  {
    label: 'react-native-worklets',
    filePath: path.join(
      __dirname,
      '..',
      'node_modules',
      'react-native-worklets',
      'android',
      'CMakeLists.txt'
    ),
    patchedBlock: `target_link_libraries(worklets log c++_shared android ReactAndroid::reactnative ReactAndroid::jsi
                      fbjni::fbjni)`,
    patterns: [
      /target_link_libraries\(worklets log ReactAndroid::jsi fbjni::fbjni\)/,
      /target_link_libraries\(worklets log ReactAndroid::reactnative ReactAndroid::jsi\s+fbjni::fbjni\)/m,
    ],
  },
  {
    label: 'react-native-reanimated',
    filePath: path.join(
      __dirname,
      '..',
      'node_modules',
      'react-native-reanimated',
      'android',
      'CMakeLists.txt'
    ),
    patchedBlock: `target_link_libraries(reanimated log c++_shared ReactAndroid::jsi fbjni::fbjni android
                      worklets)`,
    patterns: [
      /target_link_libraries\(reanimated log ReactAndroid::jsi fbjni::fbjni android\s+worklets\)/m,
    ],
  },
  {
    label: 'expo-modules-core',
    filePath: path.join(
      __dirname,
      '..',
      'node_modules',
      'expo-modules-core',
      'android',
      'CMakeLists.txt'
    ),
    patchedBlock: `target_link_libraries(
  \${PACKAGE_NAME}
  CommonSettings
  \${LOG_LIB}
  c++_shared
  fbjni::fbjni
  ReactAndroid::jsi
  android
  \${JSEXECUTOR_LIB}
  \${NEW_ARCHITECTURE_DEPENDENCIES}
)`,
    patterns: [
      /target_link_libraries\(\s+\$\{PACKAGE_NAME\}\s+CommonSettings\s+\$\{LOG_LIB\}\s+fbjni::fbjni\s+ReactAndroid::jsi\s+android\s+\$\{JSEXECUTOR_LIB\}\s+\$\{NEW_ARCHITECTURE_DEPENDENCIES\}\s+\)/m,
    ],
  },
  {
    label: 'react-native-gesture-handler',
    filePath: path.join(
      __dirname,
      '..',
      'node_modules',
      'react-native-gesture-handler',
      'android',
      'src',
      'main',
      'jni',
      'CMakeLists.txt'
    ),
    patchedBlock: `target_link_libraries(
  \${PACKAGE_NAME}
  c++_shared
  ReactAndroid::reactnative
  ReactAndroid::jsi
  fbjni::fbjni
)`,
    patterns: [
      /target_link_libraries\(\s+\$\{PACKAGE_NAME\}\s+ReactAndroid::reactnative\s+ReactAndroid::jsi\s+fbjni::fbjni\s+\)/m,
    ],
  },
  {
    label: 'react-native-screens',
    filePath: path.join(
      __dirname,
      '..',
      'node_modules',
      'react-native-screens',
      'android',
      'CMakeLists.txt'
    ),
    patchedBlock: `target_link_libraries(rnscreens
            c++_shared
            ReactAndroid::reactnative
            ReactAndroid::jsi
            fbjni::fbjni
            android
        )`,
    patterns: [
      /target_link_libraries\(rnscreens\s+ReactAndroid::reactnative\s+ReactAndroid::jsi\s+fbjni::fbjni\s+android\s+\)/m,
    ],
  },
];

for (const patch of patches) {
  if (!fs.existsSync(patch.filePath)) {
    console.log(`[postinstall] ${patch.label} CMakeLists.txt not found, skipping patch.`);
    continue;
  }

  const current = fs.readFileSync(patch.filePath, 'utf8');

  if (current.includes(patch.patchedBlock)) {
    console.log(`[postinstall] ${patch.label} patch already applied.`);
    continue;
  }

  const matchedPattern = patch.patterns.find((pattern) => pattern.test(current));

  if (!matchedPattern) {
    console.warn(`[postinstall] ${patch.label} link line not found, skipping patch.`);
    continue;
  }

  fs.writeFileSync(
    patch.filePath,
    current.replace(matchedPattern, patch.patchedBlock),
    'utf8'
  );
  console.log(`[postinstall] patched ${patch.label} CMakeLists.txt for Android STL linking.`);
}
