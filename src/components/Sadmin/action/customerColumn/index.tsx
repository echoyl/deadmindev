import { Link, useIntl, useModel } from '@umijs/max';
import { Divider, Dropdown, Image, Modal, Popover, QRCode, Space, Table, Timeline } from 'antd';
import dayjs from 'dayjs';
import { isFunction } from 'es-toolkit';
import React, { useContext, useEffect, useState } from 'react';
import { inArray, isArr } from '../../checkers';
import { RequestButtonRender } from '../../components/requestButton';
import { ExportButton, ImportButton } from '../../dev/table/toolbar';
import { fixUrlWithPrefix } from '../../helper/functions';
import { getFromObject, getMenuDataById, parseIcon, t, tplComplie } from '../../helpers';
import { SaContext } from '../../posts/table';
import TableFromBread from '../../tableFromBread';
import DropdownAction from '../../valueTypeMap/dropdownAction';
import ButtonDrawer from '../buttonDrawer';
import ButtonModal from '../buttonModal';
import Confirm from '../confirm';
import ConfirmForm from '../confirmForm';
import Print from '../print';
import RequestComponent from '../request';
import ConsoleLogShowFormValue from './items/consolelogformvalue';
import OpenIframe from './items/openiframe';
import ItemTags from './items/tag';
const CustomerColumnRender = (props) => {
  const {
    items = [],
    record: orecord,
    text,
    paramExtra = {},
    direction = 'horizontal',
    dropdown = { num: 1, text: '···' },
    type = 'table',
    dataindex,
  } = props;
  const { initialState } = useModel('@@initialState');
  const { actionRef, formRef, saTableContext, searchData = {}, url } = useContext(SaContext);
  const intl = useIntl();
  //const formValue = formRef?.current?.getFieldsValue?.(true);
  const [record, setRecord] = useState(orecord);
  const [, modalHolder] = Modal.useModal();
  //console.log('CustomerColumnRender record is  ', orecord, !formRef.current);
  //console.log('formRef', formRef);
  //console.log('dependencies', dependencies);
  //console.log(items);
  useEffect(() => {
    //console.log('type is', type);
    //console.log('record change', orecord);
    if (type == 'form' && formRef.current && Object.keys(formRef.current).length > 0) {
      //添加一个type判断 如果多层嵌套后 formRef 的context会错乱了
      //console.log('formRef is effect', orecord);
      setRecord(formRef.current.getFieldsValue?.(true));
    } else {
      //console.log('record is effect', orecord);
      setRecord(orecord);
    }
  }, [orecord, formRef]);

  //console.log(formValue);
  const parseDom = (item: any, i, percentNum = -1) => {
    let show = true;
    //const key = uid();
    //console.log('record is', record);
    if (item.if) {
      show = tplComplie(item.if, { record, user: initialState?.currentUser });
    }
    if (!show) {
      return '';
    }

    //const { fieldProps = {}, modal } = item;
    //const { value = {} } = fieldProps;
    if (item.domtype == 'divider') {
      return <Divider key={i} orientation="vertical" />;
    } else if (item.domtype == 'timeline') {
      //处理icon
      const { name, style, ...timelineProps } = item.props || {};
      const fieldName = name || dataindex;
      const timelineData = record?.[fieldName];
      const timeline_items = (Array.isArray(timelineData) ? timelineData : []).map((it: any) => {
        const new_it = { ...it };
        //兼容icon和dot两种图标配置，统一解析为icon，避免二者同时存在时图标样式重复渲染
        const rawIcon = new_it.icon ?? new_it.dot;
        delete new_it.dot;
        delete new_it.icon;
        if (rawIcon) {
          const parsedIcon = parseIcon(rawIcon);
          if (React.isValidElement(parsedIcon) || typeof parsedIcon === 'string') {
            new_it.icon = parsedIcon;
          }
        }
        return new_it;
      });
      return (
        <Timeline
          key={i}
          variant="outlined"
          style={{ paddingTop: 10, ...style }}
          {...timelineProps}
          items={timeline_items}
        />
      );
    } else if (item.domtype == 'button' || item.domtype == 'text') {
      //tooltip也支持变量读取
      if (
        (!item.btn || (!item.btn.text && !item.btn.icon)) &&
        ['edit', 'delete', 'view'].includes(item.action)
      ) {
        //如果action是编辑删除查看且未设定自定义信息，则使用默认btn
        item.btn = {
          type: 'link',
          size: 'small',
          danger: item.action == 'delete',
          ...item.btn,
          text: t(item.action, intl),
        };
      }
      if (item.btn) {
        //return <span onClick={() => console.log('777')}>test</span>;
        const styleProps = percentNum >= 0 && i >= percentNum ? { style: { width: '100%' } } : {};
        return RequestButtonRender({ record, ...item, styleProps, initialState });
      } else {
        //未设置dataindex时 返回的时record导致报错
        return dataindex ? text : '';
      }
    } else if (item.domtype == 'actions') {
      //console.log('actions', record);
      return <CustomerColumnRender type={type} key={i} items={record.items} record={record} />;
    } else if (item.domtype == 'qrcode') {
      //console.log('actions', record);
      if (item.btn) {
        const { text = '', size = 'small', errorLevel = 'M' } = item.btn;
        const tpl = tplComplie(text, { record });
        const sizeArr = { small: 120, middle: 160, large: 200 };
        return <QRCode key={i} value={tpl} size={sizeArr[size]} errorLevel={errorLevel} />;
      }
    } else if (item.domtype == 'tag' || item.domtype == 'Badge') {
      //console.log('tag text', text, item, record);
      if (text === false || text === '') {
        return null;
      }
      return (
        <ItemTags
          key={i}
          dataindex={dataindex}
          tags={isArr(text) ? text : [text]}
          color={item.color}
          bordered={item.bordered}
          icon={item.icon}
          ellipsis={item.ellipsis}
          type={item.domtype}
          data={{ ...searchData, ...record }}
        />
      );
    } else if (item.domtype == 'table') {
      //读取是否关联了菜单，关联菜单后直接读取该菜单的table列设置
      let tableColumns;
      if (item.page) {
        const menudata = getMenuDataById(initialState?.currentUser?.menuData, item.page);
        //console.log('menudata', menudata);
        tableColumns = menudata ? menudata.data?.tableColumns : [];
      } else {
        tableColumns = item.fieldProps?.value?.columns ? item.fieldProps?.value?.columns : [];
      }
      //console.log('tag text', text, item, initialState?.currentUser?.menuData, tableColumns);
      const dataSource = item.fieldProps?.cal
        ? tplComplie(item.fieldProps.cal, {
            record,
            user: initialState?.currentUser,
            func: true,
          })
        : text;
      return (
        <Table
          key={'table_' + i}
          dataSource={dataSource}
          rowKey="id"
          {...item.fieldProps?.value}
          columns={tableColumns.filter((v) => v.hideInTable !== true && v.title)}
        />
      );
    } else if (item.domtype == 'dayjsfrom') {
      return dayjs(text).fromNow();
    } else if (item.render && isFunction(item.render)) {
      return item.render?.(record);
    }
    return '';
  };
  const getRequestData = (_rqdata: Record<string, any>) => {
    const rqdata: Record<string, any> = {};
    Object.keys(_rqdata).map((k) => {
      const tplc = tplComplie(_rqdata[k], { record });
      rqdata[k] = tplc ? tplc : '';
    });
    return rqdata;
  };
  const getItemsDom = (items, percentNum = -1) => {
    return items
      ?.map((itemx, i) => {
        const item = isFunction(itemx) ? itemx() : itemx;
        const dom = parseDom(item, i, percentNum);
        const styleProps = percentNum >= 0 && i >= percentNum ? { style: { width: '100%' } } : {};
        //key为固定值，之前用动态uid后导致一些bug
        const key = item.action + '.' + i;
        //console.log('dom', dom, item);
        if (dom === '') return '';
        const { fieldProps = {}, modal } = item;
        const { value = {} } = fieldProps;
        //解析request.data 支持读取record中的数据
        const newRequestData = getRequestData(item.request?.data || {});
        const newRequestGetData = getRequestData(item.request?.paramdata || {});
        const requestUrl = fixUrlWithPrefix(url, item.request?.url);
        if (item.action == 'confirmForm') {
          const { idName = 'id' } = value;
          const dataId = getFromObject(record, idName);
          return (
            <ConfirmForm
              key={key}
              trigger={dom}
              msg={item.modal?.msg}
              formColumns={item.modal?.formColumns}
              page={item.modal?.page}
              url={requestUrl}
              postUrl={item.request?.postUrl}
              data={{ ...paramExtra, ...newRequestData }}
              paramdata={{ ...paramExtra, ...newRequestGetData }}
              afterActionType={item.request?.afterActionType}
              dataId={dataId}
              {...value}
              callback={(ret) => {
                //location.reload();
                if (!ret) {
                  return;
                }
                if (!ret.code) {
                  if (!item.request?.afterActionType || item.request?.afterActionType == 'reload') {
                    actionRef?.current?.reload();
                  }

                  formRef?.current?.setFieldsValue?.({});
                  //formRef?.current?.resetFields();
                }
              }}
            />
          );
        } else if (item.action == 'confirm') {
          //request.data 参数支持读取当前行的数据
          return (
            <Confirm
              key={key}
              dataId={record?.id}
              record={record}
              trigger={dom}
              //trigger={false}
              url={requestUrl}
              data={{ ...paramExtra, ...newRequestData }}
              method={item.request?.method ? item.request?.method : 'post'}
              msg={item.modal?.msg}
              title={item.modal?.title}
              type={item.modal?.type}
              afterActionType={item.request?.afterActionType}
            />
          );
        } else if (item.action == 'request') {
          return (
            <RequestComponent
              key={key}
              trigger={dom}
              requestParam={{ ...item.request, url: requestUrl, data: newRequestData }}
            />
          );
        } else if (item.action == 'print') {
          return (
            <Print
              key={key}
              dataId={record?.id}
              trigger={(click) => <div onClick={click}>{dom}</div>}
              url={requestUrl}
              data={{ ...paramExtra, ...newRequestData }}
              record={record}
              title={item.modal?.title}
              {...item.fieldProps?.value}
            />
          );
        } else if (item.action == 'modalTable') {
          //console.log('modalTable record', record);
          if (!fieldProps) {
            return dom;
          }

          return (
            <ButtonModal
              key={key}
              trigger={dom}
              title={modal?.title}
              modalProps={{ footer: null, ...modal?.drawerProps }}
              onCancel={() => {
                actionRef.current?.reload();
              }}
              minHeight={650}
            >
              <TableFromBread
                scrollHeight={450}
                key={key}
                fieldProps={fieldProps}
                menu_page_id={modal?.page}
                record={record}
                type="modal"
              />
            </ButtonModal>
          );
        } else if (item.action == 'drawerTable') {
          //console.log('modalTable', fieldProps);
          if (!fieldProps) {
            return dom;
          }

          return (
            <ButtonDrawer
              key={key}
              trigger={dom}
              title={tplComplie(modal?.title, { record })}
              drawerProps={modal?.drawerProps}
              width={1000}
            >
              <TableFromBread
                fieldProps={fieldProps}
                record={record}
                menu_page_id={modal?.page}
                type="drawer"
                //scrollHeight="calc(100vh - 330px)"
              />
            </ButtonDrawer>
          );
        } else if (item.action == 'drawer') {
          return (
            <ButtonDrawer
              key={key}
              trigger={dom}
              title={tplComplie(modal?.title, { record })}
              drawerProps={modal?.drawerProps}
              width={modal?.width}
            >
              {modal?.childrenRender?.(record)}
            </ButtonDrawer>
          );
        } else if (item.action == 'dropdown') {
          const modelName = item.request?.modelName || dataindex;
          return (
            <DropdownAction
              key={key}
              fieldNames="id,title"
              {...item.request}
              url={requestUrl}
              modelName={modelName}
              value={text}
              id={record.id}
              {...value}
            />
          );
        } else if (item.action == 'popover') {
          //检测弹出的类型

          const {
            content = '',
            size = 'small',
            errorLevel = 'M',
            bordered = false,
            type = 'text',
          } = item.popover;
          const tpl = tplComplie(content, { record });
          let popcontent = tpl;
          const sizeArr = { small: 120, middle: 160, large: 200 };
          if (type == 'qrcode') {
            popcontent = (
              <QRCode
                key={key}
                value={tpl}
                size={sizeArr[size] ?? 120}
                errorLevel={errorLevel}
                bordered={bordered}
              />
            );
          } else if (type == 'img') {
            popcontent = <Image width={sizeArr[size] ?? 120} src={tpl} />;
          }
          const trigger = item.popover?.trigger || 'click';
          return (
            <Popover key={key} content={popcontent} trigger={trigger}>
              {dom}
            </Popover>
          );
        } else if (inArray(item.action, ['edit', 'delete', 'view']) > -1) {
          const xkey = key + '_' + item.action;
          return dom
            ? React.cloneElement(dom, {
                key: xkey,
                onClick: async () => {
                  saTableContext?.[item.action](record, value);
                },
              })
            : null;
        } else if (item.action == 'import') {
          return (
            <ImportButton
              key={key}
              {...item}
              uploadProps={{
                ...item.uploadProps,
                data: { ...item.request?.data, ...item.uploadProps?.data, id: record?.id || 0 },
              }}
              styleProps={styleProps}
            />
          );
        } else if (item.action == 'export') {
          return (
            <ExportButton
              key={key}
              {...item}
              request={{
                ...item.request,
                url: requestUrl,
                data: { ...item.request?.data, ids: record?.id ? [record?.id] : [], ...paramExtra },
              }}
              styleProps={styleProps}
            />
          );
        } else if (item.action == 'link') {
          const to = tplComplie(value?.to, { record, user: initialState?.currentUser });
          return (
            <Link key={key} to={to}>
              {dom}
            </Link>
          );
        } else if (item.action == 'alink') {
          const to = tplComplie(value?.href, { record, user: initialState?.currentUser });
          return (
            <a key={key} href={to} target="_blank" rel="noreferrer">
              {dom}
            </a>
          );
        } else if (item.action == 'iframe') {
          const src = tplComplie(value?.src, { record, user: initialState?.currentUser });
          return <OpenIframe key={key} trigger={dom} {...value} src={src} />;
        } else if (item.action == 'console') {
          return <ConsoleLogShowFormValue key={key} />;
        } else {
          return <span key={key}>{dom}</span>;
        }
      })
      .filter((v) => v);
  };
  if (!record || Object.keys(record).length < 1) {
    //return null;2025-05-17没有record或者record为空则不显示，先关闭这个设置。不知道当时为什么添加这个设置
  }
  //dropdown的设置 num 表示预留几个直接出现 text-显示的文字
  const itemsDom = getItemsDom(
    items,
    direction == 'dropdown' ? (dropdown.num ? dropdown.num : 0) : -1,
  );
  return (
    <>
      {modalHolder}
      {direction == 'dropdown' ? (
        <Space>
          {itemsDom.filter((v, i) => i < dropdown.num)}
          {itemsDom.length > dropdown.num ? (
            <Dropdown
              key="action_dropdown"
              trigger="click"
              menu={{
                items: itemsDom
                  .filter((v, i) => i >= dropdown.num)
                  .map((v, i) => {
                    //console.log(label);
                    return {
                      label: v,
                      key: i,
                    };
                  }),
              }}
            >
              <a onClick={(e) => e.preventDefault()}>{dropdown.text ? dropdown.text : '···'}</a>
            </Dropdown>
          ) : null}
        </Space>
      ) : itemsDom.length == 1 ? (
        itemsDom
      ) : (
        <Space orientation={direction}>{itemsDom}</Space>
      )}
    </>
  );
};
export const CustomerColumnRenderTable = (text, props) => {
  const { fieldProps, record } = props;
  const { items } = fieldProps;
  //console.log('CustomerColumnRenderTable render', fieldProps);
  //const [formValue, setFormValue] = useState();
  //const { formRef } = useContext(SaContext);
  // if (!record) {
  //   const formValue = formRef?.current?.getFieldsValue?.(true);
  // } else {

  // }

  //console.log('formRef', formRef, props);
  // useEffect(() => {
  //   if (!record && formRef.current) {
  //     setTimeout(() => {
  //       setFormValue(formRef.current.getFieldsValue());
  //     }, 500);
  //   }
  // }, []);
  //console.log(formRef, formValue);
  return <CustomerColumnRender {...fieldProps} record={record ? record : false} text={text} />;
};

export default CustomerColumnRender;
