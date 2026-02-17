'use strict'

const path = require('path')
const fs = require('fs')
const gulp = require('gulp')
const del = require('del')
const browserSync = require('browser-sync').create()
const JSON5 = require('json5')
const dartSass = require('sass')
const gulpSass = require('gulp-sass')(dartSass)
const sourcemaps = require('gulp-sourcemaps')
const autoprefixer = require('gulp-autoprefixer')
const plumber = require('gulp-plumber')
const gulpData = require('gulp-data')
const nunjucks = require('gulp-nunjucks')

function assets () {
  return gulp
    .src([
      'node_modules/@salesforce-ux/design-system/assets/**/*.{woff,woff2,txt,jpg,png,gif,svg}',
      'src/assets/**/*.{woff,woff2,txt,jpg,png,gif,svg}'
    ])
    .pipe(gulp.dest('dist/assets'))
}

function favicon () {
  return gulp
    .src([
      'src/favicon*.*'
    ], { base: 'src' })
    .pipe(gulp.dest('dist'))
}

const sharedData = JSON5.parse(fs.readFileSync('./src/views/data/shared.json', 'utf8'))

const getData = (file) => {
  const dataPath = path.resolve('./src/views/data/' + path.basename(file.path, '.html') + '.json')
  let fileData = { shared: sharedData }

  try {
    fileData = Object.assign(fileData, JSON5.parse(fs.readFileSync(dataPath, 'utf8')))
  } catch (e) {
    // Don't fail if the JSON is badly formed or the file doesn't exist
  }
  return fileData
}

function views () {
  return gulp
    .src([
      'src/views/**/*.html',
      '!src/views/**/_*.html'
    ], { base: 'src/views' })
    .pipe(gulpData(getData))
    .pipe(nunjucks.compile())
    .pipe(gulp.dest('dist'))
}

function scripts () {
  return gulp
    .src([
      'src/scripts/**/*.js'
    ], { base: 'src' })
    .pipe(gulp.dest('dist/'))
}

function styles () {
  return gulp
    .src('src/styles/**/index.scss')
    .pipe(plumber())
    .pipe(sourcemaps.init())
    .pipe(gulpSass.sync({
      silenceDeprecations: ['legacy-js-api', 'import', 'global-builtin']
    }).on('error', gulpSass.logError))
    .pipe(autoprefixer({ overrideBrowserslist: ['last 2 versions'], remove: false }))
    .pipe(sourcemaps.write('.'))
    .pipe(gulp.dest('dist/styles'))
    .pipe(browserSync.stream({ match: '**/*.css' }))
}

function clean () {
  return del(['dist'], { dot: true })
}

const build = gulp.series(clean, gulp.parallel(assets, views, styles, scripts, favicon))

function serve (done) {
  browserSync.init({
    notify: false,
    server: 'dist',
    open: false
  })

  gulp.watch('src/styles/**/*.scss', styles)
  gulp.watch([
    'src/views/**/*.html',
    'src/views/data/*.json'
  ], views)
  gulp.watch('src/assets/**/*.{woff,woff2,txt,jpg,png,gif,svg}', assets)
  gulp.watch('src/scripts/**/*.js', scripts)
  gulp.watch([
    'dist/**/*.html',
    'dist/scripts/**/*.js',
    'dist/assets/*.{woff,woff2,txt,jpg,png,gif,svg}',
    'dist/assets/styles/*.css'
  ]).on('change', browserSync.reload)
  done()
}

exports.assets = assets
exports.favicon = favicon
exports.views = views
exports.scripts = scripts
exports.styles = styles
exports.clean = clean
exports.build = build
exports.default = gulp.series(build, serve)
