import React from 'react';
import { act, render } from '@testing-library/react';
import ArcGISMapView from '@arcgis/core/views/MapView';
import Search from '@arcgis/core/widgets/Search';
import SketchViewModel from '@arcgis/core/widgets/Sketch/SketchViewModel';
import GraphicsLayer from '@arcgis/core/layers/GraphicsLayer';
import * as watchUtils from '@arcgis/core/core/watchUtils';
import MapView from './MapView';

jest.mock('@arcgis/core/views/MapView', () => jest.fn());
jest.mock('@arcgis/core/Map', () => jest.fn());
jest.mock('@arcgis/core/geometry/Extent', () => jest.fn());
jest.mock('@arcgis/core/geometry/support/webMercatorUtils', () => ({
  project: (geometry) => geometry,
}));
jest.mock('@arcgis/core/Basemap', () => jest.fn());
jest.mock('@arcgis/core/layers/VectorTileLayer', () => jest.fn());
jest.mock('@arcgis/core/widgets/Locate', () => jest.fn());
jest.mock('@arcgis/core/widgets/Sketch/SketchViewModel', () => jest.fn());
jest.mock('@arcgis/core/Graphic', () => jest.fn());
jest.mock('@arcgis/core/layers/GraphicsLayer', () => jest.fn());
jest.mock('@arcgis/core/widgets/Search', () => jest.fn());
jest.mock('@arcgis/core/core/watchUtils', () => ({ whenFalse: jest.fn() }));

test('keeps one search input across updates and cleans it up on unmount', () => {
  let selectResult;
  const destroyView = jest.fn();
  SketchViewModel.mockImplementation(() => ({ on: jest.fn(), destroy: jest.fn() }));
  GraphicsLayer.mockImplementation(() => ({ add: jest.fn(), removeAll: jest.fn() }));
  watchUtils.whenFalse.mockReturnValue({ remove: jest.fn() });
  ArcGISMapView.mockImplementation(() => ({
    ui: { add: jest.fn(), move: jest.fn(), remove: jest.fn() },
    when: (callback) => callback(),
    destroy: destroyView,
  }));
  Search.mockImplementation(() => {
    const input = document.createElement('input');
    input.id = 'searchWidget-input';
    document.getElementById('searchWidget').appendChild(input);
    return {
      on: (name, callback) => {
        selectResult = callback;
      },
      clear: jest.fn(),
      destroy: () => input.remove(),
    };
  });

  const previousHandler = jest.fn();
  const currentHandler = jest.fn();
  const renderMap = (handler, location, visible = true) => (
    <>
      <div id="searchWidget" />
      <input className="searchAddress" />
      <input className="mapPoint" />
      <span id="search-button" />
      <span id="hide-search-button" />
      {visible && <MapView onMapLocationChange={handler} mapLocation={location} />}
    </>
  );
  const { container, rerender, unmount } = render(renderMap(previousHandler, null));
  for (let i = 0; i < 5; i += 1) {
    rerender(renderMap(currentHandler, { latitude: 52.48, longitude: -1.89 }));
  }

  expect(container.querySelectorAll('#searchWidget input')).toHaveLength(1);
  expect(Search).toHaveBeenCalledTimes(1);
  act(() => {
    selectResult({
      result: {
        name: 'Birmingham',
        feature: { geometry: { latitude: 52.48, longitude: -1.89 } },
      },
    });
  });
  expect(currentHandler).toHaveBeenCalledWith({ latitude: 52.48, longitude: -1.89 });
  expect(previousHandler).not.toHaveBeenCalled();

  const searchContainer = container.querySelector('#searchWidget');
  rerender(renderMap(currentHandler, null, false));
  expect(searchContainer.querySelectorAll('input')).toHaveLength(0);
  expect(destroyView).toHaveBeenCalledTimes(1);
  rerender(renderMap(currentHandler, null));
  expect(searchContainer.querySelectorAll('input')).toHaveLength(1);
  unmount();
  expect(searchContainer.querySelectorAll('input')).toHaveLength(0);
  expect(destroyView).toHaveBeenCalledTimes(2);
});
