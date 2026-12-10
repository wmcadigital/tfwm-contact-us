import React, { useEffect, useRef } from 'react';
import PropTypes from 'prop-types';

import MapView from '@arcgis/core/views/MapView';
import Map from '@arcgis/core/Map';
import Extent from '@arcgis/core/geometry/Extent';
import * as webMercatorUtils from '@arcgis/core/geometry/support/webMercatorUtils';

import Basemap from '@arcgis/core/Basemap';
import VectorTileLayer from '@arcgis/core/layers/VectorTileLayer';
import Locate from '@arcgis/core/widgets/Locate';
import SketchViewModel from '@arcgis/core/widgets/Sketch/SketchViewModel';
import Graphic from '@arcgis/core/Graphic';
import GraphicsLayer from '@arcgis/core/layers/GraphicsLayer';
import Search from '@arcgis/core/widgets/Search';

// import watchUtils from '@arcgis/core/core/watchUtils';
const watchUtils = require('@arcgis/core/core/watchUtils');

// Extent of the seven WMCA local authorities from TfWM's ONS boundary dataset.
const westMidlandsSearchExtent = new Extent({
  xmin: -2.20582929070029,
  ymin: 52.346143072298,
  xmax: -1.4194393956622,
  ymax: 52.6623785851729,
  spatialReference: { wkid: 4326 },
});

const getMapPointCoordinates = (mapPoint) => {
  const query = mapPoint.match(/[?&]query=([^&]+)/)?.[1];
  if (!query) return null;

  const [latitude, longitude] = decodeURIComponent(query).split(',').map(Number);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  return { latitude, longitude };
};

const isValidLocation = (location) =>
  location &&
  Number.isFinite(Number(location.latitude)) &&
  Number.isFinite(Number(location.longitude));

const MapViewContent = ({
  initialMapPoint = '',
  initialAddress = '',
  mapLocation,
  onMapLocationChange = () => {},
}) => {
  const initialValues = useRef({ initialMapPoint, initialAddress, mapLocation });
  const locationChangeHandler = useRef(onMapLocationChange);

  useEffect(() => {
    locationChangeHandler.current = onMapLocationChange;
  }, [onMapLocationChange]);

  useEffect(() => {
    const initialPoint = getMapPointCoordinates(initialValues.current.initialMapPoint);
    const initialLocation =
      initialPoint ||
      (isValidLocation(initialValues.current.mapLocation)
        ? initialValues.current.mapLocation
        : null);
    const graphicsLayer = new GraphicsLayer();

    const basemap = new Basemap({
      baseLayers: [
        new VectorTileLayer({
          id: 'wmca-basemap',
          portalItem: {
            // set the basemap to the one being used: https://tfwm.maps.arcgis.com/home/item.html?id=53f165a8863c4d40ba017042e248355e
            id: '53f165a8863c4d40ba017042e248355e',
          },
        }),
      ],
    });
    const map = new Map({
      basemap,
      layers: [graphicsLayer],
    });
    const view = new MapView({
      map,
      container: 'mapDiv',
      center: initialLocation
        ? [Number(initialLocation.longitude), Number(initialLocation.latitude)]
        : [-2.0047209, 52.4778132],
      zoom: initialLocation ? 16 : 8,
    });

    let sketchVM;
    const addPointButton = document.getElementById('addPoint');
    const removePointButton = document.getElementById('removePoint');
    const locateBtn = new Locate({
      view,
    });
    const searchWidget = new Search({
      view,
      container: 'searchWidget',
      searchTerm: initialValues.current.initialAddress,
      includeDefaultSources: ({ defaultSources }) => {
        defaultSources.forEach((source) => {
          const locatorSource = source;
          locatorSource.countryCode = 'GB';
          locatorSource.filter = { geometry: westMidlandsSearchExtent };
        });
        return defaultSources;
      },
    });
    const searchButton = document.getElementById('search-button');
    const hideSearchButton = document.getElementById('hide-search-button');
    view.ui.add(searchWidget, 'none');
    searchWidget.on('select-result', (event) => {
      document.querySelector('.searchAddress').value = event.result.name;
      const resultGeometry = event.result.feature.geometry;
      const geographicPoint = webMercatorUtils.project(resultGeometry, { wkid: 4326 });
      locationChangeHandler.current({
        latitude: geographicPoint.latitude,
        longitude: geographicPoint.longitude,
      });
    });
    let disposed = false;
    const addPoint = () => sketchVM.create('point');
    const removePoint = () => {
      graphicsLayer.removeAll();
      document.querySelector('.mapPoint').value = '';
      addPointButton.style.display = 'inline';
      removePointButton.style.display = 'none';
    };
    view.when(() => {
      if (disposed) return;
      // Create a new instance of sketchViewModel
      const pointSymbol = {
        type: 'simple-marker',
        style: 'circle',
        size: 20,
        color: '#3c1053',
        outline: {
          width: 1,
          style: 'solid',
          color: '#9d5baf',
        },
      };
      sketchVM = new SketchViewModel({
        view,
        layer: graphicsLayer,
        pointSymbol,
      });
      if (initialPoint) {
        graphicsLayer.add(
          new Graphic({
            geometry: {
              type: 'point',
              x: initialPoint.longitude,
              y: initialPoint.latitude,
              spatialReference: { wkid: 4326 },
            },
            symbol: pointSymbol,
          })
        );
        addPointButton.style.display = 'none';
        removePointButton.style.display = 'inline';
      }
      // show add point button
      const addBtn = document.querySelector('#addPoint');
      if (!initialPoint) addBtn.style.display = 'inline';
      addPointButton.addEventListener('click', addPoint);
      removePointButton.addEventListener('click', removePoint);
      // new point
      sketchVM.on('create', (event) => {
        if (event.state === 'complete') {
          // remove add point button once it's been added
          const addPointBtn = document.querySelector('#addPoint');
          addPointBtn.style.display = 'none';
          // add remove point button
          const removePointBtn = document.querySelector('#removePoint');
          removePointBtn.style.display = 'inline';
          // set x y geometry
          const point = webMercatorUtils.project(event.graphic.geometry, { wkid: 4326 });
          const x = point.latitude;
          const y = point.longitude;
          // add point data to form input
          document.querySelector(
            '.mapPoint'
          ).value = `https://www.google.com/maps/search/?api=1&query=${x},${y}`;
          sessionStorage.setItem('latitude', x);
          sessionStorage.setItem('longitude', y);
        }
      });
      // point is selected
      sketchVM.on('update', (event) => {
        if (event.state === 'start') {
          // disable submit button
          const subBtn = document.querySelector('.submit');
          subBtn.disabled = true;
          subBtn.classList.add('wmnds-btn--disabled');
        }
      });
      // move point
      sketchVM.on('update', (event) => {
        if (event.state === 'complete') {
          // enable submit button
          const subBtn = document.querySelector('.submit');
          subBtn.disabled = false;
          subBtn.classList.remove('wmnds-btn--disabled');
          // set x y geometry
          const point = webMercatorUtils.project(event.graphics[0].geometry, { wkid: 4326 });
          const x = point.latitude;
          const y = point.longitude;
          // add point data to form input
          document.querySelector(
            '.mapPoint'
          ).value = `https://www.google.com/maps/search/?api=1&query=${x},${y}`;
        }
      });
    });
    // Hide the loading indicator when the view stops updating
    let observedSearchInput;
    const handleSearchInputChange = () => {
      searchButton.style.display = 'none';
      hideSearchButton.style.display = 'inline';

      const searchList = document.querySelector('.esri-menu__list');
      searchList?.classList.add('wmnds-autocomplete-suggestions');
    };
    const updateHandle = watchUtils.whenFalse(view, 'updating', function handleViewUpdate() {
      // search input style
      const searchContainer = document.querySelector('.esri-search__input-container');
      const searchInput = document.querySelector('#searchWidget-input');

      searchContainer?.classList.add('wmnds-autocomplete');
      searchInput?.classList.add('wmnds-fe-input');
      searchInput?.classList.add('wmnds-autocomplete__input');
      searchInput?.classList.add('wmnds-col-1');
      // searchInput?.insertAdjacentHTML(
      //   'beforebegin',
      //   '<svg className="wmnds-autocomplete__icon"><use xlink:href="#wmnds-general-search" href="#wmnds-general-search"></use></svg>'
      // );
      if (searchInput !== observedSearchInput) {
        observedSearchInput?.removeEventListener('change', handleSearchInputChange);
        searchInput?.addEventListener('change', handleSearchInputChange);
        observedSearchInput = searchInput;
      }
    });
    const clearSearch = () => {
      searchWidget.clear();
      searchButton.style.display = 'inline';
      hideSearchButton.style.display = 'none';
    };
    hideSearchButton.addEventListener('click', clearSearch);
    // Move ui elements into the right position
    view.ui.move(['zoom'], 'top-right');
    view.ui.move(['attribution'], 'bottom');
    view.ui.add(locateBtn, { position: 'top-right' });
    return () => {
      disposed = true;
      addPointButton.removeEventListener('click', addPoint);
      removePointButton.removeEventListener('click', removePoint);
      hideSearchButton.removeEventListener('click', clearSearch);
      observedSearchInput?.removeEventListener('change', handleSearchInputChange);
      updateHandle.remove();
      sketchVM?.destroy();
      view.ui.remove(searchWidget);
      searchWidget.destroy();
      view.destroy();
    };
  }, []);

  return (
    <>
      <button
        type="button"
        id="addPoint"
        className="wmnds-btn wmnds-btn--secondary wmnds-m-t-md wmnds-m-r-md"
      >
        Add Point
      </button>
      <button
        type="button"
        id="removePoint"
        style={{ display: 'none' }}
        className="wmnds-btn wmnds-btn--secondary wmnds-m-t-md wmnds-m-r-md"
      >
        Remove Point
      </button>
      <div id="mapDiv" />
    </>
  );
};

MapViewContent.propTypes = {
  initialMapPoint: PropTypes.string,
  initialAddress: PropTypes.string,
  mapLocation: PropTypes.shape({
    latitude: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    longitude: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  }),
  onMapLocationChange: PropTypes.func,
};

MapViewContent.defaultProps = {
  initialMapPoint: '',
  initialAddress: '',
  mapLocation: null,
  onMapLocationChange: () => {},
};

export default MapViewContent;
