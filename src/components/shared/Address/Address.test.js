import React from 'react';
import { render, screen } from '@testing-library/react';
import Address from './Address';

jest.mock('../MapView/MapView', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: (props) =>
      React.createElement('div', {
        'data-testid': 'map-view',
        'data-map-point': props.initialMapPoint,
        'data-address': props.initialAddress,
        'data-latitude': props.mapLocation.latitude,
        'data-longitude': props.mapLocation.longitude,
      }),
  };
});

test('restores saved map point and address when returning to map view', () => {
  const mapPoint = 'https://www.google.com/maps/search/?api=1&query=52.48,-1.89';
  const mapLocation = { latitude: 52.48, longitude: -1.89 };
  const { container } = render(
    <Address
      name="address"
      defaultValue={{
        value: [
          ['mapPoint', mapPoint],
          ['address', 'Birmingham'],
        ],
      }}
      required={false}
      register={jest.fn()}
      errors={[]}
      inputs={[]}
      unregister={jest.fn()}
      allowMapView
      mapViewMode
      mapLocation={mapLocation}
      onMapLocationChange={jest.fn()}
    />
  );

  expect(screen.getByText('List view')).toBeInTheDocument();
  expect(container.querySelector('input[name="mapPoint"]')).toHaveValue(mapPoint);
  expect(container.querySelector('input[name="address"]')).toHaveValue('Birmingham');
  expect(screen.getByTestId('map-view')).toHaveAttribute('data-map-point', mapPoint);
  expect(screen.getByTestId('map-view')).toHaveAttribute('data-address', 'Birmingham');
  expect(screen.getByTestId('map-view')).toHaveAttribute('data-latitude', '52.48');
  expect(screen.getByTestId('map-view')).toHaveAttribute('data-longitude', '-1.89');
});
